import postgres from "postgres";
import { mockDatabase } from "~/server/database/placeholder-data/placeholder-data";
import {
  seedDonationRecords,
  seedDonations,
  seedFeePayments,
  seedFees,
  seedHouseholds,
  seedResidents,
  seedSessions,
  seedUsers,
} from "~/server/database/placeholder-data/seed-database-table";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
const sql = postgres(process.env.DATABASE_URL);

try {
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(424242)`;

    // Order matters because of foreign keys
    await seedUsers(tx, mockDatabase.users);
    await seedSessions(tx, mockDatabase.sessions);
    await seedHouseholds(tx, mockDatabase.households);
    await seedResidents(tx, mockDatabase.residents);
    await seedFees(tx, mockDatabase.fees);
    await seedFeePayments(tx, mockDatabase.feePayments);
    await seedDonations(tx, mockDatabase.donations);
    await seedDonationRecords(tx, mockDatabase.donationRecords);
  });
  console.log("Database seeded successfully.");
} catch (error) {
  console.error("Database seeding failed:", error);
  process.exitCode = 1;
} finally {
  await sql.end();
}
