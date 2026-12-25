import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getMany } from "~/server/database/common/DatabaseFetch";
import {
  Tables,
  type DonationDB,
  type HouseholdDB,
  type SessionDB,
  type UserDB,
} from "~/server/database/common/Schema";
import {
  seedDonations,
  seedDonationRecords,
  seedFees,
  seedFeePayments,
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
import {
  createContributionForRequest,
  getContributionsForRequest,
  validateContributionInput,
} from "~/server/service/contributions";
import { HouseholdStatus } from "~/types/Household";
import type { DonationID, HouseHoldID } from "~/types/Ids";
import { UserRole } from "~/types/User";
import { generateUUID } from "~/types/UUID";

const url = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

describe("contribution input validation", () => {
  const validDonationId = generateUUID() as DonationID;
  const validHouseholdId = generateUUID() as HouseHoldID;

  it("accepts valid contribution input", () => {
    //79
    const res = validateContributionInput({
      donationId: validDonationId,
      householdId: validHouseholdId,
      amount: 200000,
      contributionDate: "2026-10-15",
    });
    expect(res.ok).toBe(true);
  });

  it("rejects invalid UUIDs for donationId and householdId", () => {
    //80
    expect(
      validateContributionInput({
        donationId: "not-a-uuid",
        householdId: validHouseholdId,
        amount: 200000,
        contributionDate: "2026-10-15",
      }).ok,
    ).toBe(false);

    expect(
      validateContributionInput({
        donationId: validDonationId,
        householdId: "not-a-uuid",
        amount: 200000,
        contributionDate: "2026-10-15",
      }).ok,
    ).toBe(false);
  });

  it("rejects amount <= 0, decimals, or > MAX_PG_INT", () => {
    //81
    for (const amount of [0, -100, 12.5, 2_147_483_648, "abc"]) {
      expect(
        validateContributionInput({
          donationId: validDonationId,
          householdId: validHouseholdId,
          amount,
          contributionDate: "2026-10-15",
        }).ok,
      ).toBe(false);
    }
  });

  it("rejects invalid contributionDate", () => {
    //82
    for (const contributionDate of ["", "2026-02-30", "invalid-date"]) {
      expect(
        validateContributionInput({
          donationId: validDonationId,
          householdId: validHouseholdId,
          amount: 100000,
          contributionDate,
        }).ok,
      ).toBe(false);
    }
  });
});

describe.skipIf(!url)("contribution service (PostgreSQL integration)", () => {
  // All tables live in a temporary schema, so real data is never touched
  const schema = `test_contributions_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  let admin: postgres.Sql;
  let sql: postgres.Sql;

  let staffUser: UserDB;
  let residentUser: UserDB;
  let staffToken: string;
  let residentToken: string;
  let campaign: DonationDB;
  let household: HouseholdDB;

  const authedRequest = (token: string, origin = "http://localhost:3000") =>
    new Request("http://localhost:3000/dashboard/contributions", {
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${token}`,
        host: "localhost:3000",
        origin,
      },
    });

  beforeAll(async () => {
    admin = postgres(url!, { max: 1 });
    await admin.unsafe(`CREATE SCHEMA ${schema}`);
    sql = postgres(url!, { max: 1, connection: { search_path: schema } });

    // Create the tables inside the temporary schema
    await seedUsers(sql, []);
    await seedSessions(sql, []);
    await seedHouseholds(sql, []);
    await seedResidents(sql, []);
    await seedFees(sql, []);
    await seedFeePayments(sql, []);
    await seedDonations(sql, []);
    await seedDonationRecords(sql, []);
  });

  afterAll(async () => {
    await sql?.end();
    await admin?.unsafe(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin?.end();
  });

  beforeEach(async () => {
    await sql`TRUNCATE TABLE contributions, donations, payments, fees, residents, households, sessions, users CASCADE`;

    staffToken = generateSessionToken();
    residentToken = generateSessionToken();

    staffUser = {
      id: generateUUID(),
      email: "staff@bluemoon.test",
      passwordHash: "hash",
      name: "Staff User",
      role: UserRole.STAFF,
      createdAt: "2026-10-01T00:00:00Z",
      updatedAt: "2026-10-01T00:00:00Z",
      deletedAt: null,
    };
    residentUser = {
      id: generateUUID(),
      email: "resident@bluemoon.test",
      passwordHash: "hash",
      name: "Resident User",
      role: "RESIDENT" as UserRole,
      createdAt: "2026-10-01T00:00:00Z",
      updatedAt: "2026-10-01T00:00:00Z",
      deletedAt: null,
    };

    const sessions: SessionDB[] = [
      {
        id: generateUUID(),
        userId: staffUser.id,
        token: hashSessionToken(staffToken),
        createdAt: "2026-10-01T00:00:00Z",
        expiresAt: "2099-01-01T00:00:00Z",
      },
      {
        id: generateUUID(),
        userId: residentUser.id,
        token: hashSessionToken(residentToken),
        createdAt: "2026-10-01T00:00:00Z",
        expiresAt: "2099-01-01T00:00:00Z",
      },
    ];

    campaign = {
      id: generateUUID() as DonationID,
      name: "Quỹ khuyến học 2026",
      startDate: "2026-10-01",
      endDate: "2026-12-31",
    };

    household = {
      id: generateUUID() as HouseHoldID,
      headId: null,
      number: 1203,
      status: HouseholdStatus.ACTIVE,
    };

    await seedUsers(sql, [staffUser, residentUser]);
    await seedSessions(sql, sessions);
    await seedDonations(sql, [campaign]);
    await seedHouseholds(sql, [household]);
  });

  it("records a contribution using session user as recordedBy and lists it", async () => {
    //83
    const res = await createContributionForRequest(sql, authedRequest(staffToken), {
      donationId: campaign.id,
      householdId: household.id,
      amount: 250000,
      contributionDate: "2026-10-15",
    });
    expect(res).toEqual({ ok: true, data: undefined });

    const listRes = await getContributionsForRequest(sql, authedRequest(staffToken));
    expect(listRes.ok).toBe(true);
    if (!listRes.ok) return;
    expect(listRes.data).toHaveLength(1);
    expect(listRes.data[0]).toMatchObject({
      donationId: campaign.id,
      donationName: "Quỹ khuyến học 2026",
      householdId: household.id,
      householdNumber: "1203",
      amount: 250000,
      contributionDate: "2026-10-15",
      recordedBy: staffUser.id,
      recordedByName: "Staff User",
    });
  });

  it("allows multiple contributions from the same household in the same campaign", async () => {
    //84
    await createContributionForRequest(sql, authedRequest(staffToken), {
      donationId: campaign.id,
      householdId: household.id,
      amount: 100000,
      contributionDate: "2026-10-10",
    });
    await createContributionForRequest(sql, authedRequest(staffToken), {
      donationId: campaign.id,
      householdId: household.id,
      amount: 150000,
      contributionDate: "2026-10-20",
    });

    const rows = await getMany(sql, Tables.contributions);
    expect(rows).toHaveLength(2);
  });

  it("rejects unauthenticated, cross-origin, and unauthorized requests", async () => {
    //85
    const input = {
      donationId: campaign.id,
      householdId: household.id,
      amount: 100000,
      contributionDate: "2026-10-15",
    };
    const noSession = new Request("http://localhost:3000/dashboard/contributions", {
      headers: { host: "localhost:3000", origin: "http://localhost:3000" },
    });

    expect((await createContributionForRequest(sql, noSession, input)).ok).toBe(false);
    expect((await getContributionsForRequest(sql, noSession)).ok).toBe(false);
    expect((await getContributionsForRequest(sql, authedRequest(residentToken))).ok).toBe(false);
    expect(
      (await createContributionForRequest(
        sql,
        authedRequest(staffToken, "http://evil.example"),
        input,
      )).ok,
    ).toBe(false);
    expect(
      (await createContributionForRequest(sql, authedRequest(residentToken), input)).ok,
    ).toBe(false);
  });

  it("rejects non-existent campaign or household", async () => {
    //86
    expect((await createContributionForRequest(sql, authedRequest(staffToken), {
      donationId: generateUUID() as DonationID,
      householdId: household.id,
      amount: 100000,
      contributionDate: "2026-10-15",
    })).ok).toBe(false);

    expect((await createContributionForRequest(sql, authedRequest(staffToken), {
      donationId: campaign.id,
      householdId: generateUUID() as HouseHoldID,
      amount: 100000,
      contributionDate: "2026-10-15",
    })).ok).toBe(false);
  });
});