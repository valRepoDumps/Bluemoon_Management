import {
  getMany,
  getOne,
  insertOne,
  type Tx,
} from "~/server/database/common/DatabaseFetch";
import { Tables } from "~/server/database/common/Schema";
import { getSessionUser, isSameOriginRequest } from "~/server/service/auth";
import type { DonationID, DonationRecordID, HouseHoldID, UserID } from "~/types/Ids";
import { UserRole } from "~/types/User";
import { generateUUID, isUUID } from "~/types/UUID";
import { Err, Ok, type Result } from "~/utils/result";

const MAX_PG_INT = 2_147_483_647;
const ALLOWED_ROLES: string[] = [
  UserRole.ADMIN,
  UserRole.MANAGER,
  UserRole.STAFF,
];

export interface ContributionView {
  id: DonationRecordID;
  donationId: DonationID;
  donationName: string;
  householdId: HouseHoldID;
  householdNumber: string;
  amount: number;
  contributionDate: string;
  recordedBy: UserID;
  recordedByName: string;
}

export interface NewContributionInput {
  donationId: DonationID;
  householdId: HouseHoldID;
  amount: number | string;
  contributionDate: string;
}

interface ValidatedContribution {
  donationId: DonationID;
  householdId: HouseHoldID;
  amount: number;
  contributionDate: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeContributionDate(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
      return null;
    }
    return `${trimmed}T00:00:00.000Z`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

/**
 * Validates untrusted contribution form input.
 */
export function validateContributionInput(input: unknown): Result<ValidatedContribution> {
  const values = isRecord(input) ? input : {};
  const donationId = typeof values.donationId === "string" ? values.donationId.trim() : "";
  const householdId = typeof values.householdId === "string" ? values.householdId.trim() : "";
  const rawAmount = String(values.amount ?? "").trim();
  const rawDate = typeof values.contributionDate === "string" ? values.contributionDate : "";

  if (!donationId || !isUUID(donationId)) {
    return Err("Vui lòng chọn đợt đóng góp hợp lệ.");
  }

  if (!householdId || !isUUID(householdId)) {
    return Err("Vui lòng chọn hộ gia đình hợp lệ.");
  }

  if (!rawAmount || !/^\d+$/.test(rawAmount)) {
    return Err("Số tiền đóng góp phải là số nguyên dương.");
  }

  const amount = Number(rawAmount);
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_PG_INT) {
    return Err("Số tiền đóng góp phải lớn hơn 0 và không vượt quá giới hạn cho phép.");
  }

  const contributionDate = normalizeContributionDate(rawDate);
  if (!contributionDate) {
    return Err("Ngày đóng góp không hợp lệ.");
  }

  return Ok({
    donationId: donationId as DonationID,
    householdId: householdId as HouseHoldID,
    amount,
    contributionDate,
  });
}

/**
 * Lists all contribution records joined with campaign name, household number,
 * and recorder name (never exposing sensitive user fields).
 */
export async function getContributionsForRequest(
  sql: Tx,
  request: Request,
): Promise<Result<ContributionView[]>> {
  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Unauthenticated");
  }

  if (!ALLOWED_ROLES.includes(session.user.role)) {
  return Err("Bạn không có quyền xem danh sách đóng góp.");
}

  try {
    const [contributions, donations, households, users] = await Promise.all([
      getMany(sql, Tables.contributions),
      getMany(sql, Tables.donations),
      getMany(sql, Tables.households),
      getMany(sql, Tables.users),
    ]);

    const donationNameById = new Map(donations.map((d) => [d.id, d.name]));
    const householdNumberById = new Map(
      households.map((h) => [h.id, String(h.number)]),
    );
    const userNameById = new Map(users.map((u) => [u.id, u.name]));

    const views: ContributionView[] = contributions.map((c) => ({
      id: c.id,
      donationId: c.donationId,
      donationName: donationNameById.get(c.donationId) ?? "Đợt đóng góp không xác định",
      householdId: c.householdId,
      householdNumber: householdNumberById.get(c.householdId) ?? "—",
      amount: c.amount,
      contributionDate: c.contributionDate.slice(0, 10),
      recordedBy: c.recordedBy,
      recordedByName: userNameById.get(c.recordedBy) ?? "Không xác định",
    }));

    views.sort(
      (a, b) =>
        b.contributionDate.localeCompare(a.contributionDate) ||
        a.donationName.localeCompare(b.donationName) ||
        a.householdNumber.localeCompare(b.householdNumber, undefined, { numeric: true }),
    );

    return Ok(views);
  } catch (error) {
    console.error("Get contributions error:", error);
    return Err("Không thể tải danh sách đóng góp. Vui lòng thử lại.");
  }
}

/**
 * Validates and records a new household contribution for a donation campaign.
 * `recordedBy` is always derived from the authenticated session user.
 */
export async function createContributionForRequest(
  sql: Tx,
  request: Request,
  input: NewContributionInput,
): Promise<Result> {
  if (!isSameOriginRequest(request)) return Err("Yêu cầu không hợp lệ.");

  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }
  if (!ALLOWED_ROLES.includes(session.user.role)) {
    return Err("Bạn không có quyền ghi nhận khoản đóng góp.");
  }

  const validated = validateContributionInput(input);
  if (!validated.ok) return Err(validated.error);

  try {
    const [donation, household] = await Promise.all([
      getOne(sql, Tables.donations, { id: validated.data.donationId }),
      getOne(sql, Tables.households, { id: validated.data.householdId }),
    ]);

    if (!donation) {
      return Err("Đợt đóng góp không tồn tại.");
    }
    if (!household) {
      return Err("Hộ gia đình không tồn tại.");
    }

    await insertOne(sql, Tables.contributions, {
      id: generateUUID(),
      donationId: validated.data.donationId,
      householdId: validated.data.householdId,
      amount: validated.data.amount,
      contributionDate: validated.data.contributionDate,
      recordedBy: session.user.id,
    });

    return Ok();
  } catch (error) {
    console.error("Create contribution error:", error);
    return Err("Không thể ghi nhận khoản đóng góp. Vui lòng thử lại.");
  }
}
