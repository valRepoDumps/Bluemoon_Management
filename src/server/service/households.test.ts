import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getMany, withTransaction } from "~/server/database/common/DatabaseFetch";
import { Tables } from "~/server/database/common/Schema";
import type { HouseholdDB, ResidentDB, SessionDB, UserDB } from "~/server/database/common/Schema";
import {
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
  createHouseholdForRequest,
  getHouseholdsForRequest,
  type NewHousehold,
} from "~/server/service/households";
import { HouseholdStatus } from "~/types/Household";
import { UserRole } from "~/types/User";
import { generateUUID } from "~/types/UUID";
import { addRejectValueConstraint, dropConstraint } from "~/server/database/common/DatabaseFetch";
import { getISOStringFromNow, getTodayISOString } from "~/utils/time";
const url = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;

describe.skipIf(!url)("household service (PostgreSQL integration)", () => {
  const schema = `test_households_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  let admin: postgres.Sql;
  let sql: postgres.Sql;

  const staffId = generateUUID();
  const outsiderId = generateUUID();
  const staffToken = generateSessionToken();
  const outsiderToken = generateSessionToken();
  const existingHouseholdId = generateUUID();
  const existingHeadId = generateUUID();

  const buildRequest = ({
    token = staffToken as string | null,
    origin = "http://localhost:3000",
  } = {}) => {
    const headers: Record<string, string> = { host: "localhost:3000", origin };
    if (token) headers.cookie = `${SESSION_COOKIE_NAME}=${token}`;
    return new Request("http://localhost:3000/_server", { method: "POST", headers });
  };

  const input = (overrides: Partial<NewHousehold> = {}): NewHousehold => ({
    number: "501",
    headName: "Lê Văn Cường",
    headPhone: "0909123456",
    headBirthDate: "1992-08-15",
    ...overrides,
  });

  // getHouseholdsForRequest returns Result<HouseholdView[]>; unwrap it or fail the test.
  const listHouseholds = async (request = buildRequest()) => {
    const result = await getHouseholdsForRequest(sql, request);
    if (!result.ok) throw new Error(result.error);
    return result.data;
  };

  const counts = async () => ({
    households: (await getMany(sql, Tables.households)).length,
    residents: (await getMany(sql, Tables.residents)).length,
  });

  // Asserts the call is rejected with this message and writes nothing
  const expectRejected = async (
    data: NewHousehold,
    message: string,
    request = buildRequest(),
  ) => {
    const before = await counts();
    const result = await createHouseholdForRequest(sql, request, data);
    expect(result).toEqual({ ok: false, error: message });
    expect(await counts()).toEqual(before);
  };

  beforeAll(async () => {
    admin = postgres(url!, { max: 1 });
    await admin.unsafe(`CREATE SCHEMA ${schema}`);
    sql = postgres(url!, { max: 1, connection: { search_path: schema } });

    const now = getTodayISOString();
    const expiresAt = getISOStringFromNow(60*60);

    const user = (id: UserDB["id"], email: string, role: UserRole): UserDB => ({
      id,
      email,
      passwordHash: "unused",
      name: "Người dùng thử",
      role,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    const session = (userId: UserDB["id"], token: string): SessionDB => ({
      id: generateUUID(),
      userId,
      token: hashSessionToken(token),
      createdAt: now,
      expiresAt,
    });

    const households: HouseholdDB[] = [
      { id: existingHouseholdId, headId: existingHeadId, number: 101, status: HouseholdStatus.ACTIVE },
    ];

    const residents: ResidentDB[] = [
      {
        id: existingHeadId,
        householdId: existingHouseholdId,
        name: "Chủ hộ Có Sẵn",
        phoneNumber: "0912345678",
        birthDate: "1980-05-10",
        relationship: "Chủ hộ",
      },
    ];

    await withTransaction(sql, async (tx) => {
      await seedUsers(tx, [
        user(staffId, "staff@test.local", UserRole.STAFF),
        // A role that is not in the allowed list
        user(outsiderId, "outsider@test.local", "NOT_ALLOWED" as UserRole),
      ]);
      await seedSessions(tx, [session(staffId, staffToken), session(outsiderId, outsiderToken)]);
      await seedHouseholds(tx, households);
      await seedResidents(tx, residents);
    });
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await sql?.end();
    await admin?.unsafe(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await admin?.end();
  });

  it("lists households with their head and residents", async () => {
    //1
    const list = await listHouseholds();
    const household = list.find((h) => h.id === existingHouseholdId);

    expect(household?.number).toBe("101");
    expect(household?.residents).toHaveLength(1);
    expect(household?.head).toMatchObject({
      id: existingHeadId,
      name: "Chủ hộ Có Sẵn",
      birthDate: "1980-05-10",
    });
  });

  it("refuses to list households without a session", async () => {
    //2
    const result = await getHouseholdsForRequest(sql, buildRequest({ token: null }));
    expect(result).toEqual({ ok: false, error: "Unauthenticated" });
  });

  it("creates a household with its head resident and trims input", async () => {
    //3
    const result = await createHouseholdForRequest(
      sql,
      buildRequest(),
      input({ number: " 501 ", headName: " Lê Văn Cường " }),
    );
    expect(result.ok).toBe(true);

    const list = await listHouseholds();
    const created = list.find((h) => h.number === "501");

    expect(created?.status).toBe("ACTIVE");
    expect(created?.residents).toHaveLength(1);
    expect(created?.head).toMatchObject({
      name: "Lê Văn Cường",
      phoneNumber: "0909123456",
      birthDate: "1992-08-15",
      relationship: "Chủ hộ",
    });
  });

  it("stores an empty phone number as null", async () => {
    //4
    const result = await createHouseholdForRequest(
      sql,
      buildRequest(),
      input({ number: "502", headPhone: "" }),
    );
    expect(result.ok).toBe(true);

    const list = await listHouseholds();
    expect(list.find((h) => h.number === "502")?.head?.phoneNumber).toBeNull();
  });

  it("rejects a duplicate apartment number", async () => {
    //5
    await expectRejected(input({ number: "101" }), "Số căn hộ này đã tồn tại.");
  });

  it("rejects a request without a session", async () => {
    //6
    await expectRejected(
      input({ number: "503" }),
      "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
      buildRequest({ token: null }),
    );
  });

  it("rejects a user without permission", async () => {
    //7
    await expectRejected(
      input({ number: "504" }),
      "Bạn không có quyền thêm hộ gia đình.",
      buildRequest({ token: outsiderToken }),
    );
  });

  it("rejects a cross-origin request", async () => {
    //8
    await expectRejected(
      input({ number: "505" }),
      "Yêu cầu không hợp lệ.",
      buildRequest({ origin: "https://evil.example.com" }),
    );
  });

  it.each([
    { label: "blank apartment number", data: { number: "   " } },
    //9
    { label: "apartment number over 50 characters", data: { number: "1".repeat(51) } },
    //10
    { label: "blank head name", data: { headName: "" } },
    //11
    { label: "head name over 255 characters", data: { headName: "a".repeat(256) } },
    //12
    { label: "missing birth date", data: { headBirthDate: "" } },
    //13
  ])("rejects $label", async ({ data }) => {
    await expectRejected(input(data), "Vui lòng nhập số căn hộ, tên chủ hộ và ngày sinh hợp lệ.");
  });

  it("rejects an invalid phone number", async () => {
    //14
    await expectRejected(input({ headPhone: "abc-invalid" }), "Số điện thoại không hợp lệ.");
  });

  it.each(["2020-02-30", "not-a-date", "2099-01-01"])(
    //15, 16, 17
    "rejects birth date %s",
    async (headBirthDate) => {
      await expectRejected(input({ headBirthDate }), "Ngày sinh không hợp lệ.");
    },
  );

  it("rolls back the household if inserting the resident fails", async () => {
    //18
    // Force the second insert in the transaction to fail
    await addRejectValueConstraint(sql, "residents", "name", "FAIL", "reject_test_name");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    await expectRejected(
      input({ number: "506", headName: "FAIL" }),
      "Không thể thêm hộ gia đình. Vui lòng thử lại.",
    );

    expect(log).toHaveBeenCalled();
    log.mockRestore();
    await dropConstraint(sql, "residents", "reject_test_name");
    //cleaup!
  });
});