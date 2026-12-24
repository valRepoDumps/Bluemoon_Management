import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  getMany,
  getOne,
  insertOne,
} from "~/server/database/common/DatabaseFetch";
import {
  Tables,
  type HouseholdDB,
  type SessionDB,
  type UserDB,
} from "~/server/database/common/Schema";
import {
  seedDonations,
  seedDonationRecords,
  seedHouseholds,
  seedSessions,
  seedUsers,
} from "~/server/database/placeholder-data/seed-database-table";
import {
  generateSessionToken,
  hashSessionToken,
  SESSION_COOKIE_NAME,
} from "~/server/service/auth";
import {
  createDonationForRequest,
  deleteDonationForRequest,
  getDonationsForRequest,
  type NewDonationCampaign,
  validateDonationCampaignInput,
} from "~/server/service/donations";
import { HouseholdStatus } from "~/types/Household";
import { UserRole } from "~/types/User";
import { generateUUID } from "~/types/UUID";

const url = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

describe("donation campaign input validation", () => {
  it("TC01: rejects an empty campaign name", () => {
    //63
    expect(
      validateDonationCampaignInput({
        name: "",
        startDate: "2026-12-15",
      }).ok,
    ).toBe(false);
  });

  it("TC02: accepts a valid name and valid dates", () => {
    //64
    expect(
      validateDonationCampaignInput({
        name: "  Security Cameras  ",
        startDate: "2026-12-15",
        endDate: "2027-01-15",
      }),
    ).toEqual({
      ok: true,
      data: {
        name: "Security Cameras",
        startDate: "2026-12-15",
        endDate: "2027-01-15",
      },
    });
  });

  it("TC03: rejects an end date before the start date", () => {
    //65
    expect(
      validateDonationCampaignInput({
        name: "Security Cameras",
        startDate: "2027-01-15",
        endDate: "2027-01-14",
      }).ok,
    ).toBe(false);
  });

  it("TC04: rejects a missing start date", () => {
    //66
    expect(
      validateDonationCampaignInput({
        name: "Security Cameras",
        startDate: "",
      }).ok,
    ).toBe(false);
  });

  it("TC05: accepts a campaign with no end date", () => {
    //67
    expect(
      validateDonationCampaignInput({
        name: "Security Cameras",
        startDate: "2026-12-15",
        endDate: "",
      }),
    ).toEqual({
      ok: true,
      data: {
        name: "Security Cameras",
        startDate: "2026-12-15",
        endDate: null,
      },
    });
  });

  it("TC06: rejects invalid date values", () => {
    //68
    expect(
      validateDonationCampaignInput({
        name: "Security Cameras",
        startDate: "2026-02-30",
      }).ok,
    ).toBe(false);
    expect(
      validateDonationCampaignInput({
        name: "Security Cameras",
        startDate: "2026-12-15",
        endDate: "not-a-date",
      }).ok,
    ).toBe(false);
  });

  it("rejects whitespace-only and overlong campaign names", () => {
    //69
    expect(
      validateDonationCampaignInput({
        name: "  ",
        startDate: "2026-12-15",
      }).ok,
    ).toBe(false);
    expect(
      validateDonationCampaignInput({
        name: "x".repeat(256),
        startDate: "2026-12-15",
      }).ok,
    ).toBe(false);
  });

  it("rejects malformed input objects", () => {
    //70
    expect(validateDonationCampaignInput(null).ok).toBe(false);
  });
});

describe.skipIf(!url)("donation campaign service (PostgreSQL integration)", () => {
  const schema = `test_donations_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  let admin: postgres.Sql;
  let sql: postgres.Sql;

  const staffId = generateUUID();
  const managerId = generateUUID();
  const adminId = generateUUID();
  const outsiderId = generateUUID();
  const householdId = generateUUID();
  const staffToken = generateSessionToken();
  const managerToken = generateSessionToken();
  const adminToken = generateSessionToken();
  const outsiderToken = generateSessionToken();

  const buildRequest = ({
    token = staffToken as string | null,
    origin = "http://localhost:3000",
  } = {}) => {
    const headers: Record<string, string> = { host: "localhost:3000", origin };
    if (token) headers.cookie = `${SESSION_COOKIE_NAME}=${token}`;
    return new Request("http://localhost:3000/_server", { method: "POST", headers });
  };

  const validInput = (
    overrides: Partial<NewDonationCampaign> = {},
  ): NewDonationCampaign => ({
    name: "Buy Security Cameras",
    startDate: "2026-12-15",
    endDate: "2027-01-15",
    ...overrides,
  });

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
      {
        id: managerId,
        email: "manager@bluemoon.com",
        passwordHash: "x",
        name: "Manager",
        role: UserRole.MANAGER,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
      {
        id: adminId,
        email: "admin@bluemoon.com",
        passwordHash: "x",
        name: "Admin",
        role: UserRole.ADMIN,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
      {
        id: outsiderId,
        email: "viewer@bluemoon.com",
        passwordHash: "x",
        name: "Viewer",
        role: "VIEWER" as UserRole,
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
      {
        id: generateUUID(),
        userId: managerId,
        token: hashSessionToken(managerToken),
        createdAt: now,
        expiresAt: "2099-01-01T00:00:00Z",
      },
      {
        id: generateUUID(),
        userId: adminId,
        token: hashSessionToken(adminToken),
        createdAt: now,
        expiresAt: "2099-01-01T00:00:00Z",
      },
      {
        id: generateUUID(),
        userId: outsiderId,
        token: hashSessionToken(outsiderToken),
        createdAt: now,
        expiresAt: "2099-01-01T00:00:00Z",
      },
    ];
    const households: HouseholdDB[] = [
      {
        id: householdId,
        headId: null,
        number: 1203,
        status: HouseholdStatus.ACTIVE,
      },
    ];

    await sql.begin(async (tx) => {
      await seedUsers(tx, users);
      await seedSessions(tx, sessions);
      await seedHouseholds(tx, households);
      await seedDonations(tx, []);
      await seedDonationRecords(tx, []);
    });
  });

  beforeEach(async () => {
    await sql`DELETE FROM contributions`;
    await sql`DELETE FROM ${sql(Tables.donations)}`;
  });

  afterAll(async () => {
    await sql?.end();
    await admin?.unsafe(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin?.end();
  });

  it("creates and lists a campaign, allowing an open-ended end date", async () => {
    //71
    const created = await createDonationForRequest(
      sql,
      buildRequest(),
      validInput({ name: "  Security Cameras  ", endDate: "" }),
    );
    expect(created).toEqual({ ok: true, data: undefined });

    const listed = await getDonationsForRequest(sql, buildRequest());
    expect(listed).toEqual({
      ok: true,
      data: [
        {
          donation_id: expect.any(String),
          name: "Security Cameras",
          start_date: "2026-12-15",
        },
      ],
    });
  });

  it("allows ADMIN, MANAGER, and STAFF to create and delete campaigns", async () => {
    //72
    const authorizedUsers = [
      { role: "STAFF", token: staffToken },
      { role: "MANAGER", token: managerToken },
      { role: "ADMIN", token: adminToken },
    ];

    for (const authorizedUser of authorizedUsers) {
      const name = `${authorizedUser.role} campaign`;
      expect(
        await createDonationForRequest(
          sql,
          buildRequest({ token: authorizedUser.token }),
          validInput({ name }),
        ),
      ).toEqual({ ok: true, data: undefined });

      const listed = await getDonationsForRequest(sql, buildRequest());
      expect(listed.ok).toBe(true);
      if (!listed.ok) continue;
      const campaign = listed.data.find((item) => item.name === name);
      expect(campaign).toBeDefined();
      if (!campaign) continue;

      expect(
        await deleteDonationForRequest(
          sql,
          buildRequest({ token: authorizedUser.token }),
          { donationId: campaign.donation_id },
        ),
      ).toEqual({ ok: true, data: undefined });
    }
    expect(await getMany(sql, Tables.donations)).toHaveLength(0);
  });

  it("rejects unauthenticated, unauthorized, and cross-origin creation", async () => {
    //73
    expect(
      await createDonationForRequest(sql, buildRequest({ token: null }), validInput()),
    ).toMatchObject({ ok: false });
    expect(
      await createDonationForRequest(
        sql,
        buildRequest({ token: outsiderToken }),
        validInput(),
      ),
    ).toEqual({ ok: false, error: "Bạn không có quyền thêm đợt đóng góp." });
    expect(
      await createDonationForRequest(
        sql,
        buildRequest({ origin: "https://evil.example.com" }),
        validInput(),
      ),
    ).toEqual({ ok: false, error: "Yêu cầu không hợp lệ." });
    expect(await getMany(sql, Tables.donations)).toHaveLength(0);
  });

  it("rejects invalid names and date ranges", async () => {
    //74
    const invalidInputs = [
      validInput({ name: "  " }),
      validInput({ name: "x".repeat(256) }),
      validInput({ startDate: "" }),
      validInput({ startDate: "2026-02-30" }),
      validInput({ endDate: "not-a-date" }),
      validInput({ startDate: "2027-01-15", endDate: "2027-01-14" }),
    ];

    for (const input of invalidInputs) {
      expect((await createDonationForRequest(sql, buildRequest(), input)).ok).toBe(false);
    }
    expect(await getMany(sql, Tables.donations)).toHaveLength(0);
  });

  it("requires authentication to list campaigns", async () => {
    //75
    expect(await getDonationsForRequest(sql, buildRequest({ token: null }))).toEqual({
      ok: false,
      error: "Unauthenticated",
    });
  });

  it("deletes a campaign when it has no linked contribution records", async () => {
    //76
    const donationId = generateUUID();
    const otherDonationId = generateUUID();
    await insertOne(sql, Tables.donations, {
      id: donationId,
      name: "Test campaign",
      startDate: "2026-12-15",
      endDate: null,
    });
    await insertOne(sql, Tables.donations, {
      id: otherDonationId,
      name: "Unrelated campaign",
      startDate: "2026-12-16",
      endDate: null,
    });

    expect(
      await deleteDonationForRequest(sql, buildRequest(), { donationId }),
    ).toEqual({ ok: true, data: undefined });
    expect(await getOne(sql, Tables.donations, { id: donationId })).toBeNull();
    expect(await getOne(sql, Tables.donations, { id: otherDonationId })).not.toBeNull();
  });

  it("preserves campaigns that have linked contribution records", async () => {
    //77
    const donationId = generateUUID();
    await insertOne(sql, Tables.donations, {
      id: donationId,
      name: "Campaign with contributions",
      startDate: "2026-12-15",
      endDate: null,
    });
    await insertOne(sql, Tables.contributions, {
      id: generateUUID(),
      donationId,
      householdId,
      amount: 1000,
      contributionDate: "2026-12-15T10:00:00Z",
      recordedBy: staffId,
    });

    expect(
      await deleteDonationForRequest(sql, buildRequest(), { donationId }),
    ).toEqual({
      ok: false,
      error: "Không thể xóa đợt đóng góp đã có khoản đóng góp liên quan.",
    });
    expect(await getOne(sql, Tables.donations, { id: donationId })).not.toBeNull();
    expect(await getMany(sql, Tables.contributions, { donationId })).toHaveLength(1);
  });

  it("rejects unauthenticated, unauthorized, and cross-origin deletion", async () => {
    //78
    const donationId = generateUUID();
    await insertOne(sql, Tables.donations, {
      id: donationId,
      name: "Protected campaign",
      startDate: "2026-12-15",
      endDate: null,
    });

    expect(
      await deleteDonationForRequest(sql, buildRequest({ token: null }), { donationId }),
    ).toMatchObject({ ok: false });
    expect(
      await deleteDonationForRequest(
        sql,
        buildRequest({ token: outsiderToken }),
        { donationId },
      ),
    ).toEqual({ ok: false, error: "Bạn không có quyền xóa đợt đóng góp." });
    expect(
      await deleteDonationForRequest(
        sql,
        buildRequest({ origin: "https://evil.example.com" }),
        { donationId },
      ),
    ).toEqual({ ok: false, error: "Yêu cầu không hợp lệ." });
    expect(await getOne(sql, Tables.donations, { id: donationId })).not.toBeNull();
  });
});
