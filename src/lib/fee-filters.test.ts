import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  getMany,
  insertOne,
} from "~/server/database/common/DatabaseFetch";
import {
  Tables,
  type HouseholdDB,
  type SessionDB,
  type UserDB,
} from "~/server/database/common/Schema";
import {
  seedFees,
  seedFeePayments,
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
  createFeeForRequest,
  deleteFeeForRequest,
  deleteFeePaymentForRequest,
  FeeStatus,
  getFeesForRequest,
  type NewFee,
} from "~/server/service/fees";
import { HouseholdStatus } from "~/types/Household";
import { UserRole } from "~/types/User";
import { generateUUID } from "~/types/UUID";

const url = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

describe.skipIf(!url)("fee service (PostgreSQL integration)", () => {
  const schema = `test_fees_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  let admin: postgres.Sql;
  let sql: postgres.Sql;

  const staffId = generateUUID();
  const outsiderId = generateUUID();
  const staffToken = generateSessionToken();
  const outsiderToken = generateSessionToken();
  const householdId = generateUUID();

  const buildRequest = ({
    token = staffToken as string | null,
    origin = "http://localhost:3000",
  } = {}) => {
    const headers: Record<string, string> = { host: "localhost:3000", origin };
    if (token) headers.cookie = `${SESSION_COOKIE_NAME}=${token}`;
    return new Request("http://localhost:3000/_server", { method: "POST", headers });
  };

  const validInput = (overrides: Partial<NewFee> = {}): NewFee => ({
    householdId,
    feeName: "Phí quản lý tháng 12/2026",
    amountDue: "850000",
    dueDate: "2099-12-31",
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
      await seedFees(tx, []);
      await seedFeePayments(tx, []);
    });
  });

  beforeEach(async () => {
    await sql`DELETE FROM payments`;
    await sql`DELETE FROM fees`;
  });

  afterAll(async () => {
    await sql?.end();
    await admin?.unsafe(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin?.end();
  });

  it("refuses to list fees without a session", async () => {
    const res = await getFeesForRequest(sql, buildRequest({ token: null }));
    expect(res).toEqual({ ok: false, error: "Unauthenticated" });
  });

  it("creates a fee and lists it with household number and status", async () => {
    const created = await createFeeForRequest(
      sql,
      buildRequest(),
      validInput({ feeName: "  Phí gửi xe tháng 12/2026  ", amountDue: "120000" }),
    );
    expect(created).toEqual({ ok: true, data: undefined });

    const list = await getFeesForRequest(sql, buildRequest());
    expect(list.ok).toBe(true);
    if (!list.ok) return;

    expect(list.data).toHaveLength(1);
    expect(list.data[0]).toMatchObject({
      householdId,
      householdNumber: "1203",
      feeName: "Phí gửi xe tháng 12/2026",
      amountDue: 120000,
      paidAmount: 0,
      dueDate: "2099-12-31",
      status: FeeStatus.UNPAID,
    });
  });

  it("computes paid and partial status from payments", async () => {
    const feeId = generateUUID();
    await insertOne(sql, Tables.fees, {
      id: feeId,
      householdId,
      feeName: "Phí quản lý",
      amountDue: 500000,
      dueDate: "2099-12-31",
    });
    await insertOne(sql, Tables.payments, {
      id: generateUUID(),
      feeId,
      amount: 200000,
      paymentDate: "2026-12-01T10:00:00Z",
      recordedBy: staffId,
    });

    const partial = await getFeesForRequest(sql, buildRequest());
    expect(partial.ok && partial.data[0].status).toBe(FeeStatus.PARTIAL);

    await insertOne(sql, Tables.payments, {
      id: generateUUID(),
      feeId,
      amount: 300000,
      paymentDate: "2026-12-02T10:00:00Z",
      recordedBy: staffId,
    });

    const paid = await getFeesForRequest(sql, buildRequest());
    expect(paid.ok && paid.data[0].status).toBe(FeeStatus.PAID);
  });

  it("rejects unauthenticated, unauthorized, and cross-origin requests", async () => {
    const noSession = await createFeeForRequest(
      sql,
      buildRequest({ token: null }),
      validInput(),
    );
    expect(noSession.ok).toBe(false);

    const forbidden = await createFeeForRequest(
      sql,
      buildRequest({ token: outsiderToken }),
      validInput(),
    );
    expect(forbidden).toEqual({
      ok: false,
      error: "Bạn không có quyền thêm khoản phí.",
    });

    const crossOrigin = await createFeeForRequest(
      sql,
      buildRequest({ origin: "https://evil.example.com" }),
      validInput(),
    );
    expect(crossOrigin).toEqual({ ok: false, error: "Yêu cầu không hợp lệ." });
    expect(await getMany(sql, Tables.fees)).toHaveLength(0);
  });

  it("rejects invalid household, blank/long feeName, invalid amountDue, and invalid dueDate", async () => {
    const cases: NewFee[] = [
      validInput({ householdId: "not-a-uuid" }),
      validInput({ householdId: generateUUID() }),
      validInput({ feeName: "   " }),
      validInput({ feeName: "a".repeat(256) }),
      validInput({ amountDue: "-100" }),
      validInput({ amountDue: "12.5" }),
      validInput({ amountDue: "99999999999" }),
      validInput({ dueDate: "" }),
      validInput({ dueDate: "2026-02-30" }),
      validInput({ dueDate: "not-a-date" }),
    ];

    for (const bad of cases) {
      const res = await createFeeForRequest(sql, buildRequest(), bad);
      expect(res.ok).toBe(false);
    }
    expect(await getMany(sql, Tables.fees)).toHaveLength(0);
  });

  it("blocks deleting a fee until all of its payments are deleted", async () => {
    const feeId = generateUUID();
    const paymentId = generateUUID();
    await insertOne(sql, Tables.fees, {
      id: feeId,
      householdId,
      feeName: "Phí quản lý",
      amountDue: 500000,
      dueDate: "2099-12-31",
    });
    await insertOne(sql, Tables.payments, {
      id: paymentId,
      feeId,
      amount: 200000,
      paymentDate: "2026-12-01T10:00:00Z",
      recordedBy: staffId,
    });

    const blocked = await deleteFeeForRequest(sql, buildRequest(), { feeId });
    expect(blocked.ok).toBe(false);
    expect(await getMany(sql, Tables.fees)).toHaveLength(1);

    expect((await deleteFeePaymentForRequest(sql, buildRequest(), { paymentId })).ok).toBe(true);
    expect((await deleteFeeForRequest(sql, buildRequest(), { feeId })).ok).toBe(true);
    expect(await getMany(sql, Tables.fees)).toHaveLength(0);
  });

  it("refuses deletion without permission or from another origin", async () => {
    const feeId = generateUUID();
    await insertOne(sql, Tables.fees, {
      id: feeId,
      householdId,
      feeName: "Phí quản lý",
      amountDue: 500000,
      dueDate: "2099-12-31",
    });

    for (const request of [
      buildRequest({ token: null }),
      buildRequest({ token: outsiderToken }),
      buildRequest({ origin: "https://evil.example.com" }),
    ]) {
      expect((await deleteFeeForRequest(sql, request, { feeId })).ok).toBe(false);
    }
    expect(await getMany(sql, Tables.fees)).toHaveLength(1);
  });
});
