import {
  deleteById,
  getMany,
  getOne,
  insertOne,
  withTransaction,
  type Tx,
} from "~/server/database/common/DatabaseFetch";
import { Tables, type DonationDB } from "~/server/database/common/Schema";
import { getSessionUser, isSameOriginRequest } from "~/server/service/auth";
import type { DonationID } from "~/types/Ids";
import type { Donation } from "~/types/Payments";
import { UserRole } from "~/types/User";
import { generateUUID, isUUID } from "~/types/UUID";
import { Err, Ok, type Result } from "~/utils/result";

const ALLOWED_ROLES: string[] = [UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF];

export interface NewDonationCampaign {
  name: string;
  startDate: string;
  endDate?: string;
}

export interface DeleteDonationCampaignInput {
  donationId: DonationID;
}

type ValidatedDonationCampaign = Pick<DonationDB, "name" | "startDate" | "endDate">;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

/**
 * Normalizes untrusted form data and validates the campaign's required fields.
 */
export function validateDonationCampaignInput(
  input: unknown,
): Result<ValidatedDonationCampaign> {
  const values = isRecord(input) ? input : {};
  const name = typeof values.name === "string" ? values.name.trim() : "";
  const startDate = typeof values.startDate === "string" ? values.startDate.trim() : "";
  const endDate = typeof values.endDate === "string" ? values.endDate.trim() : "";

  if (!name || name.length > 255) {
    return Err("Vui lòng nhập tên đợt đóng góp hợp lệ (tối đa 255 ký tự).");
  }
  if (!isValidDate(startDate)) {
    return Err("Ngày bắt đầu không hợp lệ.");
  }
  if (endDate && !isValidDate(endDate)) {
    return Err("Ngày kết thúc không hợp lệ.");
  }
  if (endDate && endDate < startDate) {
    return Err("Ngày kết thúc không được trước ngày bắt đầu.");
  }

  return Ok({ name, startDate, endDate: endDate || null });
}

/**
 * Validates and creates a donation campaign. This only writes to donations,
 * never to household contribution records.
 */
export async function createDonationForRequest(
  sql: Tx,
  request: Request,
  input: NewDonationCampaign,
): Promise<Result> {
  if (!isSameOriginRequest(request)) return Err("Yêu cầu không hợp lệ.");

  try {
    const session = await getSessionUser(sql, request);
    if (!session) {
      return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    }
    if (!ALLOWED_ROLES.includes(session.user.role)) {
      return Err("Bạn không có quyền thêm đợt đóng góp.");
    }

    const validated = validateDonationCampaignInput(input);
    if (!validated.ok) return Err(validated.error);

    await insertOne(sql, Tables.donations, {
      id: generateUUID(),
      ...validated.data,
    });

    return Ok();
  } catch (error) {
    console.error("Create donation campaign error:", error);
    return Err("Không thể tạo đợt đóng góp. Vui lòng thử lại.");
  }
}

/**
 * Deletes a campaign only when it has no household contribution records.
 * The database foreign key remains the final safeguard against concurrent inserts.
 */
export async function deleteDonationForRequest(
  sql: Tx,
  request: Request,
  input: DeleteDonationCampaignInput,
): Promise<Result> {
  if (!isSameOriginRequest(request)) return Err("Yêu cầu không hợp lệ.");

  try {
    const session = await getSessionUser(sql, request);
    if (!session) {
      return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    }
    if (!ALLOWED_ROLES.includes(session.user.role)) {
      return Err("Bạn không có quyền xóa đợt đóng góp.");
    }

    const donationId =
      typeof input?.donationId === "string" ? input.donationId.trim() : "";
    if (!isUUID(donationId)) {
      return Err("Đợt đóng góp không hợp lệ.");
    }

    return await withTransaction(sql, async (tx) => {
      const campaign = await getOne(tx, Tables.donations, { id: donationId });
      if (!campaign) return Err("Đợt đóng góp không tồn tại.");

      const contribution = await getOne(tx, Tables.contributions, { donationId });
      if (contribution) {
        return Err(
          "Không thể xóa đợt đóng góp đã có khoản đóng góp liên quan.",
        );
      }

      const deleted = await deleteById(tx, Tables.donations, donationId);
      return deleted ? Ok() : Err("Đợt đóng góp không tồn tại.");
    });
  } catch (error) {
    console.error("Delete donation campaign error:", error);
    return Err("Không thể xóa đợt đóng góp. Vui lòng thử lại.");
  }
}

/**
 * Lists campaigns for any authenticated user, sorted by start date and name.
 */
export async function getDonationsForRequest(
  sql: Tx,
  request: Request,
): Promise<Result<Donation[]>> {
  try {
    const session = await getSessionUser(sql, request);
    if (!session) return Err("Unauthenticated");

    const campaigns = await getMany(sql, Tables.donations);
    campaigns.sort(
      (a, b) =>
        a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name),
    );

    return Ok(
      campaigns.map((campaign) => ({
        donation_id: campaign.id,
        name: campaign.name,
        start_date: campaign.startDate.slice(0, 10),
        ...(campaign.endDate ? { end_date: campaign.endDate.slice(0, 10) } : {}),
      })),
    );
  } catch (error) {
    console.error("Get donation campaigns error:", error);
    return Err("Không thể tải danh sách đợt đóng góp. Vui lòng thử lại.");
  }
}
