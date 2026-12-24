import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  Tables,
  type DonationDB,
  type DonationRecordDB,
  type FeeDB,
  type FeePaymentDB,
  type HouseholdDB,
  type ResidentDB,
  type SessionDB,
  type UserDB,
} from "~/server/database/common/Schema";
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
import {
  generateSessionToken,
  hashSessionToken,
  SESSION_COOKIE_NAME,
} from "~/server/service/auth";
import { getGeneralReport } from "~/server/service/reports";
import { HouseholdStatus } from "~/types/Household";
import { UserRole } from "~/types/User";
import { generateUUID } from "~/types/UUID";

const url = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

function isoDateDaysFromNow(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoMonthStartOffset(monthOffset: number): string {
  const d = new Date();
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + monthOffset, 10));
  return target.toISOString();
}

describe.skipIf(!url)("general report service (PostgreSQL integration)", () => {
  const schema = `test_reports_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  let admin: postgres.Sql;
  let sql: postgres.Sql;

  const staffId = generateUUID();
  const staffToken = generateSessionToken();

  const buildRequest = (token: string | null = staffToken) => {
    const headers: Record<string, string> = {
      host: "localhost:3000",
      origin: "http://localhost:3000",
    };
    if (token) headers.cookie = `${SESSION_COOKIE_NAME}=${token}`;
    return new Request("http://localhost:3000/_server", { method: "GET", headers });
  };

  beforeAll(async () => {
    admin = postgres(url!, { max: 1 });
    await admin.unsafe(`CREATE SCHEMA ${schema}`);
    sql = postgres(url!, { max: 1, connection: { search_path: schema } });

    const now = "2026-12-01T00:00:00Z";
    const users: UserDB[] = [
      {
        id: staffId,
        email: "staff@bluemoon.com",
        passwordHash: "x",
        name: "Staff",
        role: UserRole.STAFF,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
    ];
    const sessions: SessionDB[] = [
      {
        id: generateUUID(),
        userId: staffId,
        token: hashSessionToken(staffToken),
        createdAt: now,
        expiresAt: "2099-01-01T00:00:00Z",
      },
    ];

    await sql.begin(async (tx) => {
      await seedUsers(tx, users);
      await seedSessions(tx, sessions);
      await seedHouseholds(tx, []);
      await seedResidents(tx, []);
      await seedFees(tx, []);
      await seedFeePayments(tx, []);
      await seedDonations(tx, []);
      await seedDonationRecords(tx, []);
    });
  });

  beforeEach(async () => {
    await sql`TRUNCATE TABLE contributions, donations, payments, fees, residents, households CASCADE`;
  });

  afterAll(async () => {
    await sql?.end();
    await admin?.unsafe(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin?.end();
  });

  it("rejects unauthenticated requests", async () => {
    const res = await getGeneralReport(sql, buildRequest(null));
    expect(res).toEqual({ ok: false, error: "Unauthenticated" });
  });

  it("returns zero statistics and 6 zero-filled months when database is empty", async () => {
    const res = await getGeneralReport(sql, buildRequest());
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.households).toEqual({
      totalHouseholds: 0,
      activeHouseholds: 0,
      vacantHouseholds: 0,
      totalResidents: 0,
      averageResidentsPerHousehold: 0,
    });
    expect(res.data.fees).toEqual({
      totalFees: 0,
      paidFees: 0,
      partialFees: 0,
      unpaidFees: 0,
      overdueFees: 0,
      totalAmountDue: 0,
      totalPaidAmount: 0,
      outstandingAmount: 0,
      collectionRate: 0,
    });
    expect(res.data.contributions).toEqual({
      totalCampaigns: 0,
      activeCampaigns: 0,
      totalTransactions: 0,
      contributingHouseholds: 0,
      totalAmount: 0,
    });
    expect(res.data.monthlyFinancials).toHaveLength(6);
    expect(res.data.monthlyFinancials.every((m) => m.feePayments === 0 && m.contributions === 0)).toBe(true);
  });

  it("computes accurate household, resident, fee, contribution, and 6-month statistics", async () => {
    const h1 = generateUUID();
    const h2 = generateUUID();
    const h3 = generateUUID();
    const households: HouseholdDB[] = [
      { id: h1, headId: null, number: 1201, status: HouseholdStatus.ACTIVE },
      { id: h2, headId: null, number: 1202, status: HouseholdStatus.ACTIVE },
      { id: h3, headId: null, number: 1203, status: HouseholdStatus.VACANT },
    ];
    const residents: ResidentDB[] = [
      { id: generateUUID(), householdId: h1, name: "A", phoneNumber: null, birthDate: "1990-01-01", relationship: "Chủ hộ" },
      { id: generateUUID(), householdId: h1, name: "B", phoneNumber: null, birthDate: "1992-01-01", relationship: "Vợ" },
      { id: generateUUID(), householdId: h2, name: "C", phoneNumber: null, birthDate: "1988-01-01", relationship: "Chủ hộ" },
    ];

    const feePaidId = generateUUID();
    const feePartialId = generateUUID();
    const feeUnpaidId = generateUUID();
    const feeOverdueId = generateUUID();
    const fees: FeeDB[] = [
      { id: feePaidId, householdId: h1, feeName: "Paid Fee", amountDue: 1000000, dueDate: isoDateDaysFromNow(10) },
      { id: feePartialId, householdId: h2, feeName: "Partial Fee", amountDue: 800000, dueDate: isoDateDaysFromNow(15) },
      { id: feeUnpaidId, householdId: h1, feeName: "Unpaid Fee", amountDue: 500000, dueDate: isoDateDaysFromNow(20) },
      { id: feeOverdueId, householdId: h2, feeName: "Overdue Fee", amountDue: 600000, dueDate: isoDateDaysFromNow(-5) },
    ];

    const currentMonthDate = isoMonthStartOffset(0);
    const prevMonthDate = isoMonthStartOffset(-2);
    const payments: FeePaymentDB[] = [
      // Two payments on the same fee to ensure no duplicate counting
      { id: generateUUID(), feeId: feePaidId, amount: 400000, paymentDate: currentMonthDate, recordedBy: staffId },
      { id: generateUUID(), feeId: feePaidId, amount: 600000, paymentDate: currentMonthDate, recordedBy: staffId },
      { id: generateUUID(), feeId: feePartialId, amount: 300000, paymentDate: prevMonthDate, recordedBy: staffId },
    ];

    const activeCampaignId = generateUUID();
    const closedCampaignId = generateUUID();
    const donations: DonationDB[] = [
      { id: activeCampaignId, name: "Active Fund", startDate: isoDateDaysFromNow(-10), endDate: isoDateDaysFromNow(20) },
      { id: closedCampaignId, name: "Closed Fund", startDate: isoDateDaysFromNow(-60), endDate: isoDateDaysFromNow(-30) },
    ];
    const contributions: DonationRecordDB[] = [
      { id: generateUUID(), donationId: activeCampaignId, householdId: h1, amount: 200000, contributionDate: currentMonthDate, recordedBy: staffId },
      { id: generateUUID(), donationId: activeCampaignId, householdId: h1, amount: 150000, contributionDate: currentMonthDate, recordedBy: staffId },
      { id: generateUUID(), donationId: closedCampaignId, householdId: h2, amount: 500000, contributionDate: prevMonthDate, recordedBy: staffId },
    ];

    await sql.begin(async (tx) => {
      await seedHouseholds(tx, households);
      await seedResidents(tx, residents);
      await seedFees(tx, fees);
      await seedFeePayments(tx, payments);
      await seedDonations(tx, donations);
      await seedDonationRecords(tx, contributions);
    });

    const res = await getGeneralReport(sql, buildRequest());
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.data.households).toEqual({
      totalHouseholds: 3,
      activeHouseholds: 2,
      vacantHouseholds: 1,
      totalResidents: 3,
      averageResidentsPerHousehold: 1,
    });

    expect(res.data.fees).toEqual({
      totalFees: 4,
      paidFees: 1,
      partialFees: 1,
      unpaidFees: 1,
      overdueFees: 1,
      totalAmountDue: 2900000,
      totalPaidAmount: 1300000,
      outstandingAmount: 1600000,
      collectionRate: 44.8,
    });

    expect(res.data.contributions).toEqual({
      totalCampaigns: 2,
      activeCampaigns: 1,
      totalTransactions: 3,
      contributingHouseholds: 2,
      totalAmount: 850000,
    });

    expect(res.data.monthlyFinancials).toHaveLength(6);
    const currentMonthKey = currentMonthDate.slice(0, 7);
    const prevMonthKey = prevMonthDate.slice(0, 7);
    expect(res.data.monthlyFinancials.find((m) => m.month === currentMonthKey)).toEqual({
      month: currentMonthKey,
      feePayments: 1000000,
      contributions: 350000,
    });
    expect(res.data.monthlyFinancials.find((m) => m.month === prevMonthKey)).toEqual({
      month: prevMonthKey,
      feePayments: 300000,
      contributions: 500000,
    });
    // Ensure remaining tables match expected state
    expect(Tables.contributions).toBe("contributions");
  });
});
