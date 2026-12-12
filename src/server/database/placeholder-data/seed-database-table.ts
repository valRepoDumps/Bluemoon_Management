import { createTable, insertMany, type Tx } from "../common/DatabaseFetch";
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

export async function seedFees(sql: Tx, fees: FeeDB[]) {
  await createTable(sql, Tables.fees);
  await insertMany(sql, Tables.fees, fees, { skipExisting: true });
}

export async function seedFeePayments(sql: Tx, payments: FeePaymentDB[]) {
  await createTable(sql, Tables.payments);
  await insertMany(sql, Tables.payments, payments, { skipExisting: true });
}

export async function seedDonations(sql: Tx, donations: DonationDB[]) {
  await createTable(sql, Tables.donations);
  await insertMany(sql, Tables.donations, donations, { skipExisting: true });
}

export async function seedDonationRecords(sql: Tx, records: DonationRecordDB[]) {
  await createTable(sql, Tables.contributions);
  await insertMany(sql, Tables.contributions, records, { skipExisting: true });
}