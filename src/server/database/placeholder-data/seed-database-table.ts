import { createTable, upsertMany, type Tx } from "../common/DatabaseFetch";
import { Tables } from "../common/Schema";
import type { UserDB, SessionDB, HouseholdDB, ResidentDB, FeeDB, DonationDB, FeePaymentDB, DonationRecordDB } from "../common/Schema";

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
  await upsertMany(sql, Tables.users, users );
}

export async function seedSessions(sql: Tx, sessions: SessionDB[]) {
  await createTable(sql, Tables.sessions);
  await upsertMany(sql, Tables.sessions, sessions );
}

export async function seedHouseholds(sql: Tx, households: HouseholdDB[]) {
  await createTable(sql, Tables.households);
  await upsertMany(sql, Tables.households, households );
}

export async function seedResidents(sql: Tx, residents: ResidentDB[]) {
  await createTable(sql, Tables.residents);
  await upsertMany(sql, Tables.residents, residents );
}

export async function seedFees(sql: Tx, fees: FeeDB[]) {
  await createTable(sql, Tables.fees);
  await upsertMany(sql, Tables.fees, fees );
}

export async function seedFeePayments(sql: Tx, payments: FeePaymentDB[]) {
  await createTable(sql, Tables.payments);
  await upsertMany(sql, Tables.payments, payments );
}

export async function seedDonations(sql: Tx, donations: DonationDB[]) {
  await createTable(sql, Tables.donations);
  await upsertMany(sql, Tables.donations, donations );
}

export async function seedDonationRecords(sql: Tx, records: DonationRecordDB[]) {
  await createTable(sql, Tables.contributions);
  await upsertMany(sql, Tables.contributions, records );
}