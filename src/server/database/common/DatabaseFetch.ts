// Generic code. Never needs editing when the schema changes.
import postgres from "postgres";
import type { UUID } from "../../../types/UUID";
import { Schema, snake, type Col, type Row, type TableName } from "./Schema";
let sqlInstance: postgres.Sql | null = null;

// Use a plain postgres(url) connection (no `transform` option).
// Works with both the main connection and a transaction handle.
export type Tx = postgres.Sql | postgres.TransactionSql;
const MAX_PARAMS = 65_534; // Postgres bind-parameter limit per statement

/**
 * Column-equality filter for database fetches, evaluated in SQL (not in JS).
 * `{ userId, deletedAt: null }` => WHERE user_id = $1 AND deleted_at IS NULL
 * Keys with `undefined` values are ignored.
 */
export type FetchFilter<K extends TableName> = Partial<Row<K>>;

/** Fields you may change with an update (the primary key is immutable). */
export type Patch<K extends TableName> = Partial<Omit<Row<K>, "id">>;

/* ---------------- Getters ---------------- */

/**Get the sql database. **/
export function getDb(): postgres.Sql {
  if (!sqlInstance) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL environment variable is not set.");
    }
    sqlInstance = postgres(url);
  }
  return sqlInstance;
}

/**
 * Every object of that kind matching `where` (all of them if omitted).
 * Filtering happens in PostgreSQL.
 */
export async function getMany<K extends TableName>(
  sql: Tx,
  name: K,
  where: FetchFilter<K> = {},
): Promise<Row<K>[]> {
  const { clause } = whereClause(sql, name, where);
  const rows = await sql`SELECT * FROM ${sql(snake(name))} ${clause}`;
  return rows.map((raw) => toObject(name, raw));
}

/** The first object matching `where`, or null. */
export async function getOne<K extends TableName>(
  sql: Tx,
  name: K,
  where: FetchFilter<K>,
  options: { forUpdate?: boolean } = {},
): Promise<Row<K> | null> {
  const { clause } = whereClause(sql, name, where);
  const lock = options.forUpdate ? sql`FOR UPDATE` : sql``;
  const rows = await sql`SELECT * FROM ${sql(snake(name))} ${clause} LIMIT 1 ${lock}`;
  return rows[0] ? toObject(name, rows[0]) : null;
}

/** Shared by insertMany and upsertMany. `conflict` builds the ON CONFLICT part from the column list. */
async function insertRows<K extends TableName>(
  sql: Tx,
  name: K,
  objects: Row<K>[],
  conflict: (columns: string[]) => ReturnType<Tx>,
): Promise<void> {
  if (objects.length === 0) return;

  const fields = Object.keys(Schema[name]);
  const columns = fields.map(snake);
  const rows = objects.map((obj) =>
    Object.fromEntries(
      fields.map((field) => [snake(field), (obj as Record<string, unknown>)[field]]),
    ),
  ) as postgres.Row[];

  const onConflict = conflict(columns);
  const chunkSize = Math.max(1, Math.floor(MAX_PARAMS / columns.length));
  for (let i = 0; i < rows.length; i += chunkSize) {
    await sql`
      INSERT INTO ${sql(snake(name))} ${sql(rows.slice(i, i + chunkSize), ...columns)}
      ${onConflict}
    `;
  }
}

/* ---------------- Inserting ---------------- */
export interface InsertOptions {
  /** Skip objects whose id already exists instead of failing (used for seeding). */
  skipExisting?: boolean;
}

export async function insertMany<K extends TableName>(
  sql: Tx,
  name: K,
  objects: Row<K>[],
  options: InsertOptions = {},
): Promise<void> {
  if (objects.length === 0) return;

  const fields = Object.keys(Schema[name]);
  const columns = fields.map(snake);
  const rows = objects.map((obj) =>
    Object.fromEntries(
      fields.map((field) => [snake(field), (obj as Record<string, unknown>)[field]]),
    ),
  ) as postgres.Row[];

  const chunkSize = Math.max(1, Math.floor(MAX_PARAMS / columns.length));

  for (let i = 0; i < rows.length; i += chunkSize) {
    await sql`
      INSERT INTO ${sql(snake(name))} ${sql(rows.slice(i, i + chunkSize), ...columns)}
      ${options.skipExisting ? sql`ON CONFLICT (id) DO NOTHING` : sql``}
    `;
  }
}

export const insertOne = <K extends TableName>(
  sql: Tx,
  name: K,
  object: Row<K>,
  options?: InsertOptions,
) => insertMany(sql, name, [object], options);

/* ---------------- Updating ---------------- */

/**
 * Sets the given fields on every row matching `where`. Returns the number of rows changed.
 * Refuses an empty `where` so a bug can never rewrite a whole table by accident.
 */
export async function updateMany<K extends TableName>(
  sql: Tx,
  name: K,
  where: FetchFilter<K>,
  patch: Patch<K>,
): Promise<number> {
  const fields = Object.keys(patch).filter(
    (f) => (patch as Record<string, unknown>)[f] !== undefined,
  );
  if (fields.length === 0) return 0;
  for (const f of fields) {
    assertField(name, f);
    if (f === "id") throw new Error("updateMany: the id column cannot be updated.");
  }

  const { clause, count } = whereClause(sql, name, where);
  if (count === 0) throw new Error(`updateMany(${String(name)}): an empty "where" is not allowed.`);

  const values = Object.fromEntries(
    fields.map((f) => [snake(f), (patch as Record<string, unknown>)[f]]),
  ) as postgres.Row;

  const result = await sql`
    UPDATE ${sql(snake(name))}
    SET ${sql(values, ...fields.map(snake))}
    ${clause}
  `;
  return result.count;
}

/** Same as updateMany; named for call sites that expect a single row. */
export const updateOne = updateMany;

/** Update a single row by primary key. Returns true if a row was changed. */
export const updateById = async <K extends TableName>(
  sql: Tx,
  name: K,
  id: UUID,
  patch: Patch<K>,
) => (await updateMany(sql, name, { id } as FetchFilter<K>, patch)) > 0;

/* ---------------- Deleting ---------------- */

/**
 * Deletes every row matching `where`. Returns the number of rows removed.
 * Refuses an empty `where` so a bug can never wipe a table by accident.
 */
export async function deleteMany<K extends TableName>(
  sql: Tx,
  name: K,
  where: FetchFilter<K>,
): Promise<number> {
  const { clause, count } = whereClause(sql, name, where);
  if (count === 0) throw new Error(`deleteMany(${String(name)}): an empty "where" is not allowed.`);
  const result = await sql`DELETE FROM ${sql(snake(name))} ${clause}`;
  return result.count;
}

export const deleteById = async <K extends TableName>(sql: Tx, name: K, id: UUID) =>
  (await deleteMany(sql, name, { id } as FetchFilter<K>)) > 0;

/**
 * Insert, and if a row with the same id already exists, overwrite its other columns.
 * Matches by id only, so a different id with the same email still fails.
 */
export async function upsertMany<K extends TableName>(
  sql: Tx,
  name: K,
  objects: Row<K>[],
): Promise<void> {
  if (objects.length === 0) return;

  const fields = Object.keys(Schema[name]);
  const columns = fields.map(snake);
  const rows = objects.map((obj) =>
    Object.fromEntries(
      fields.map((field) => [snake(field), (obj as Record<string, unknown>)[field]]),
    ),
  ) as postgres.Row[];

  // "name" = EXCLUDED."name", "email" = EXCLUDED."email", ... (every column except id)
  // Column names come from Schema, not user input, so building the string is safe.
  const setList = columns
    .filter((c) => c !== "id")
    .map((c) => `${quoteIdent(c)} = EXCLUDED.${quoteIdent(c)}`)
    .join(", ");

  const chunkSize = Math.max(1, Math.floor(MAX_PARAMS / columns.length));
  for (let i = 0; i < rows.length; i += chunkSize) {
    await sql`
      INSERT INTO ${sql(snake(name))} ${sql(rows.slice(i, i + chunkSize), ...columns)}
      ON CONFLICT (id) DO UPDATE SET ${sql.unsafe(setList)}
    `;
  }
}

export const upsertOne = <K extends TableName>(sql: Tx, name: K, object: Row<K>) =>
  upsertMany(sql, name, [object]);
/**** Constraints **** */

// DDL can't use bind parameters, so identifiers and literals are escaped by hand.
const quoteIdent = (s: string) => `"${s.replace(/"/g, '""')}"`;
/*
quoteIdent: for names
An identifier is a table or column name, like residents or name. SQL wraps it in double quotes. If the name itself contains a ", it has to be doubled.

const quoteIdent = (s: string) => `"${s.replace(/"/g, '""')}"`;

quoteIdent("residents")  // "residents"
quoteIdent('we"ird')     // "we""ird"
*/

/*
A literal is a fixed value written directly in the SQL, like 'FAIL'. SQL wraps it in single quotes. If the value contains a ', it has to be doubled.

ts
const quoteLiteral = (s: string) => `'${s.replace(/'/g, "''")}'`;

quoteLiteral("FAIL")     // 'FAIL'
quoteLiteral("O'Brien")  // 'O''Brien'
*/

const quoteLiteral = (s: string) => `'${s.replace(/'/g, "''")}'`;

/**
 * Adds `CHECK (field <> value)` to a table, so any insert/update with that value is rejected.
 * Mainly useful for tests that need a write to fail (e.g. transaction rollback).
 */
export async function addRejectValueConstraint<K extends TableName>(
  sql: Tx,
  name: K,
  field: keyof Row<K> & string,
  value: string,
  constraint: string,
): Promise<void> {
  assertField(name, field);
  await sql.unsafe(
    `ALTER TABLE ${quoteIdent(snake(name))}
     ADD CONSTRAINT ${quoteIdent(constraint)}
     CHECK (${quoteIdent(snake(field))} <> ${quoteLiteral(value)})`,
  );
}

/** Removes a constraint added above (no error if it doesn't exist). */
export async function dropConstraint(sql: Tx, name: TableName, constraint: string): Promise<void> {
  await sql.unsafe(
    `ALTER TABLE ${quoteIdent(snake(name))} DROP CONSTRAINT IF EXISTS ${quoteIdent(constraint)}`,
  );
}

/* ---------------- Transactions ---------------- */

/**
 * Runs `fn` in a transaction. If `sql` is already a transaction handle,
 * `fn` simply joins it (no nested BEGIN), so helpers can be composed freely.
 * Basically, making all the input 'transactions' atomic.
 */
export async function withTransaction<T>(sql: Tx, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if ("begin" in sql) {
    return (await (sql as postgres.Sql).begin((tx) => fn(tx))) as T;
  }
  return fn(sql);
}

/* ---------------- Internals ---------------- */

function assertField(name: TableName, field: string): void {
  if (!(field in Schema[name])) {
    throw new Error(`Unknown column "${field}" on table "${String(name)}".`);
  }
}

/** Builds `WHERE a = $1 AND b IS NULL ...` from an equality object. */
function whereClause<K extends TableName>(sql: Tx, name: K, where: FetchFilter<K>) {
  const entries = Object.entries(where).filter(([, v]) => v !== undefined);
  let clause = sql``;
  entries.forEach(([field, value], i) => {
    assertField(name, field);
    const col = sql(snake(field));
    const cond = value === null ? sql`${col} IS NULL` : sql`${col} = ${value as never}`;
    clause = i === 0 ? sql`WHERE ${cond}` : sql`${clause} AND ${cond}`;
  });
  return { clause, count: entries.length };
}

// snake_case DB row -> camelCase object, dates -> ISO strings
function toObject<K extends TableName>(name: K, raw: postgres.Row): Row<K> {
  const obj: Record<string, unknown> = {};
  for (const field of Object.keys(Schema[name])) {
    const value = raw[snake(field)];
    obj[field] = value instanceof Date ? value.toISOString() : value;
  }
  return obj as Row<K>;
}

/** CREATE TABLE IF NOT EXISTS for one table in Schema. Works on a connection or a transaction. */
export async function createTable(sql: Tx, name: TableName): Promise<void> {
  const columns = Object.entries(Schema[name] as Record<string, Col<unknown>>)
    .map(([field, c]) => `"${snake(field)}" ${c.sql}`)
    .join(", ");
  await sql.unsafe(`CREATE TABLE IF NOT EXISTS "${snake(name)}" (${columns})`);
}

/** CREATE TABLE IF NOT EXISTS for every table in Schema. */
export async function createTables() {
  let sql = getDb();
  for (const name of Object.keys(Schema) as TableName[]) {
    const columns = Object.entries(Schema[name] as Record<string, Col<unknown>>)
      .map(([field, c]) => `"${snake(field)}" ${c.sql}`)
      .join(", ");
    await sql.unsafe(`CREATE TABLE IF NOT EXISTS "${snake(name)}" (${columns})`);
  }
}
