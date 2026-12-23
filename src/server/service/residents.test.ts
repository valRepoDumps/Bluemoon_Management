import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteMany,
  getOne,
  insertOne,
  Tx,
  updateMany,
  updateOne,
  withTransaction,
} from "~/server/database/common/DatabaseFetch";
import { getSessionUser, isSameOriginRequest } from "~/server/service/auth";
import { HouseHoldID } from "~/types/Ids";
import { UserRole } from "~/types/User";
import {
  addResidentForRequest,
  removeResidentForRequest,
  updateResidentForRequest,
} from "./residents";

vi.mock("~/server/database/common/DatabaseFetch", () => ({
  getOne: vi.fn(),
  insertOne: vi.fn(),
  updateOne: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn(),
  withTransaction: vi.fn((sql, fn) => fn(sql)),
}));

vi.mock("~/server/service/auth", () => ({
  getSessionUser: vi.fn(),
  isSameOriginRequest: vi.fn(),
}));

const query = vi.fn();
const sql = query as unknown as Tx;
const request = new Request("http://localhost");
const householdId = "h1" as HouseHoldID;
const input = {
  name: "Nguyễn Văn Bình",
  phoneNumber: "0912345678",
  birthDate: "2000-01-15",
  relationship: "Con",
};

const loginAs = (role: string) =>
  vi.mocked(getSessionUser).mockResolvedValue({ user: { role } } as never);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(isSameOriginRequest).mockReturnValue(true);
  vi.mocked(withTransaction).mockImplementation((async (_: Tx, fn: (tx: Tx) => unknown) =>
    fn(sql)) as never);
  loginAs(UserRole.ADMIN);
});

const operations = {
  add: () => addResidentForRequest(sql, request, householdId, input),
  update: () => updateResidentForRequest(sql, request, householdId, "r1", input),
  remove: () => removeResidentForRequest(sql, request, householdId, "r1"),
};

describe.each(Object.entries(operations))("%s: access control", (_, run) => {
  it("rejects a cross-origin request", async () => {
    vi.mocked(isSameOriginRequest).mockReturnValue(false);
    expect((await run()).ok).toBe(false);
    expect(query).not.toHaveBeenCalled();
  });

  it("rejects a missing session", async () => {
    vi.mocked(getSessionUser).mockResolvedValue(null as never);
    expect((await run()).ok).toBe(false);
    expect(query).not.toHaveBeenCalled();
  });

  it("rejects a role without permission", async () => {
    loginAs("RESIDENT");
    expect((await run()).ok).toBe(false);
    expect(query).not.toHaveBeenCalled();
  });
});

describe("addResidentForRequest", () => {
  it.each([
    ["empty name", { name: "  " }],
    ["long name", { name: "a".repeat(256) }],
    ["bad phone", { phoneNumber: "abc" }],
    ["bad date", { birthDate: "not-a-date" }],
    ["future date", { birthDate: "2999-01-01" }],
    ["empty relationship", { relationship: "" }],
    ["second head", { relationship: "Chủ hộ" }],
  ])("rejects %s", async (_, change) => {
    const res = await addResidentForRequest(sql, request, householdId, { ...input, ...change });
    expect(res.ok).toBe(false);
    expect(insertOne).not.toHaveBeenCalled();
  });

  it("adds a member to a household with a head", async () => {
    vi.mocked(getOne).mockResolvedValueOnce({ headId: "head" } as never);
    expect((await operations.add()).ok).toBe(true);
    expect(vi.mocked(insertOne).mock.calls[0][2]).toMatchObject({ relationship: "Con" });
    expect(updateOne).not.toHaveBeenCalled();
  });

  it("makes the first resident the head", async () => {
    vi.mocked(getOne).mockResolvedValueOnce({ headId: null } as never);
    expect((await operations.add()).ok).toBe(true);
    expect(vi.mocked(insertOne).mock.calls[0][2]).toMatchObject({ relationship: "Chủ hộ" });
    expect(updateOne).toHaveBeenCalledTimes(1);
  });

  it("fails when the household does not exist", async () => {
    query.mockResolvedValueOnce([]);
    expect((await operations.add()).ok).toBe(false);
    expect(insertOne).not.toHaveBeenCalled();
  });
});

describe.each([
  ["update", operations.update],
  ["remove", operations.remove],
])("%s: database results", (_, run) => {
  it("succeeds when a row is affected", async () => {
    vi.mocked(getOne).mockResolvedValue({ headId: "someone-else" } as never);
    vi.mocked(updateMany).mockResolvedValue(1);
    vi.mocked(deleteMany).mockResolvedValue(1);
    expect((await run()).ok).toBe(true);
  });

  it("fails when no row is affected", async () => {
    query.mockResolvedValue([]);
    expect((await run()).ok).toBe(false);
  });

  it("handles a database error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    query.mockRejectedValue(new Error("db down"));
    expect((await run()).ok).toBe(false);
  });
});
