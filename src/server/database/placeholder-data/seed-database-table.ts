import { createTable, insertMany, type Tx } from "../common/DatabaseFetch";
import { Tables } from "../common/Schema";
import type { UserDB, SessionDB, HouseholdDB, ResidentDB } from "../common/Schema";

// Re-exported so existing `import type { Tx } from ".../seed-database-table"` keeps working.
export type { Tx };

// Works with both the main connection and a transaction handle.
// Pass a TransactionSql (withTransaction) and the seed is all-or-nothing:
// BEGIN
//   create users, insert users
//   create sessions, insert sessions   <- fails here
// ROLLBACK   -> database is untouched, no half-seeded tables

// Call order matters when tables have foreign keys:
// users -> sessions, households -> residents.

export async function seedUsers(sql: Tx, users: UserDB[]) {
  await createTable(sql, Tables.users);
  await insertMany(sql, Tables.users, users, { skipExisting: true });
}

export async function seedSessions(sql: Tx, sessions: SessionDB[]) {
  await createTable(sql, Tables.sessions);
  await insertMany(sql, Tables.sessions, sessions, { skipExisting: true });
}

export async function seedHouseholds(sql: Tx, households: HouseholdDB[]) {
  await createTable(sql, Tables.households);
  await insertMany(sql, Tables.households, households, { skipExisting: true });
}

export async function seedResidents(sql: Tx, residents: ResidentDB[]) {
  await createTable(sql, Tables.residents);
  await insertMany(sql, Tables.residents, residents, { skipExisting: true });
}