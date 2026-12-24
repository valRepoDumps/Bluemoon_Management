// THE file to edit when tables, columns or DB object types change.
import type { HouseholdStatus } from "~/types/Household";
import type { DonationID, DonationRecordID, FeeID, HouseHoldID, PaymentID } from "~/types/Ids";
import type { UserRole } from "~/types/User";
import { ISODate, ISODateTime } from "~/utils/time";
import type { UUID } from "../../../types/UUID";

/** One column. T = its TypeScript type, `sql` = its Postgres definition. */
export interface Col<T> {
  sql: string;
  _type: T; // type-only marker, not present at runtime
}
const col = <T>(sql: string) => ({ sql }) as Col<T>;

// DB names are the snake_case of the keys below: users.passwordHash -> users.password_hash
export const snake = (s: string) => s.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
const fk = (table: string) => `REFERENCES "${snake(table)}"(id)`;

// Key order = creation order (a table must come after the tables it references).
export const Schema = {
  users: {
    id: col<UUID>("UUID PRIMARY KEY"),
    email: col<string>("VARCHAR(255) NOT NULL UNIQUE"),
    passwordHash: col<string>("VARCHAR(255) NOT NULL"),
    name: col<string>("VARCHAR(255) NOT NULL"),
    role: col<UserRole>("VARCHAR(50) NOT NULL"),
    createdAt: col<ISODateTime>("TIMESTAMPTZ NOT NULL"),
    updatedAt: col<ISODateTime>("TIMESTAMPTZ NOT NULL"),
    deletedAt: col<ISODateTime | null>("TIMESTAMPTZ"),
  },
  sessions: {
    id: col<UUID>("UUID PRIMARY KEY"),
    userId: col<UUID>(`UUID NOT NULL ${fk("users")}`),
    token: col<string>("VARCHAR(255) NOT NULL"),
    createdAt: col<ISODateTime>("TIMESTAMPTZ NOT NULL"),
    expiresAt: col<ISODateTime>("TIMESTAMPTZ NOT NULL"),
  },
  households: {
    id: col<UUID>("UUID PRIMARY KEY"),
    headId: col<UUID | null>("UUID"),
    number: col<number>("INTEGER NOT NULL"),
    status: col<HouseholdStatus>("VARCHAR(50) NOT NULL"),
  },
  residents: {
    id: col<UUID>("UUID PRIMARY KEY"),
    householdId: col<HouseHoldID>(`UUID NOT NULL ${fk("households")} ON DELETE CASCADE`),
    name: col<string>("VARCHAR(255) NOT NULL"),
    phoneNumber: col<string | null>("VARCHAR(20)"),
    birthDate: col<ISODate>("DATE NOT NULL"),
    relationship: col<string>("VARCHAR(50) NOT NULL"),
  },
  fees: {
    id: col<FeeID>("UUID PRIMARY KEY"),
    householdId: col<HouseHoldID>(`UUID NOT NULL ${fk("households")} ON DELETE CASCADE`),
    feeName: col<string>("VARCHAR(255) NOT NULL"),
    amountDue: col<number>("INTEGER NOT NULL CHECK (amount_due >= 0)"),
    dueDate: col<ISODate>("DATE NOT NULL"),
  },
  payments: {
    id: col<PaymentID>("UUID PRIMARY KEY"),
    feeId: col<FeeID>(`UUID NOT NULL ${fk("fees")} ON DELETE CASCADE`),
    amount: col<number>("INTEGER NOT NULL CHECK (amount > 0)"),
    paymentDate: col<ISODateTime>("TIMESTAMPTZ NOT NULL"),
    recordedBy: col<UUID>(`UUID NOT NULL ${fk("users")}`),
  },
  donations: {
    id: col<DonationID>("UUID PRIMARY KEY"),
    name: col<string>("VARCHAR(255) NOT NULL"),
    startDate: col<ISODate>("DATE NOT NULL"),
    endDate: col<ISODate | null>("DATE"),
  },
  contributions: {
    id: col<DonationRecordID>("UUID PRIMARY KEY"),
    donationId: col<DonationID>(`UUID NOT NULL ${fk("donations")} ON DELETE CASCADE`),
    householdId: col<HouseHoldID>(`UUID NOT NULL ${fk("households")} ON DELETE CASCADE`),
    amount: col<number>("INTEGER NOT NULL CHECK (amount > 0)"),
    contributionDate: col<ISODateTime>("TIMESTAMPTZ NOT NULL"),
    recordedBy: col<UUID>(`UUID NOT NULL ${fk("users")}`),
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} satisfies Record<string, { id: Col<UUID> } & Record<string, Col<any>>>;

/* ---- Types below are derived. Nothing to edit. ---- */

export type TableName = keyof typeof Schema;

export type Row<K extends TableName> = {
  [F in keyof (typeof Schema)[K]]: (typeof Schema)[K][F] extends Col<infer T> ? T : never;
};

/** Tables.users -> 'users' */
export const Tables = Object.fromEntries(
  Object.keys(Schema).map((table) => [table, snake(table)]),
) as { [K in TableName]: Snake<K> };

/** Columns.users.passwordHash -> 'password_hash' */
export const Columns = Object.fromEntries(
  Object.entries(Schema).map(([table, cols]) => [
    table,
    Object.fromEntries(Object.keys(cols).map((field) => [field, snake(field)])),
  ]),
) as { [K in TableName]: { [F in keyof (typeof Schema)[K] & string]: Snake<F> } };

export interface ObjDB {
  id: UUID;
}
export type UserDB = Row<typeof Tables.users>;
export type SessionDB = Row<typeof Tables.sessions>;
export type HouseholdDB = Row<typeof Tables.households>;
export type ResidentDB = Row<typeof Tables.residents>;
export type FeeDB = Row<typeof Tables.fees>;
export type FeePaymentDB = Row<typeof Tables.payments>;
export type DonationDB = Row<typeof Tables.donations>;
export type DonationRecordDB = Row<typeof Tables.contributions>;
/* ---- Enum-like access to DB names (derived, nothing to edit) ---- */

// Type-level snake_case, so Columns.users.passwordHash has the literal type 'password_hash'
type Snake<S extends string> = S extends `${infer H}${infer R}`
  ? `${H extends Lowercase<H> ? H : `_${Lowercase<H>}`}${Snake<R>}`
  : S;
