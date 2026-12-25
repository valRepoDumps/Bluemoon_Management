import {
  deleteMany,
  getOne,
  insertOne,
  Tx,
  updateMany,
  updateOne,
  withTransaction,
} from "~/server/database/common/DatabaseFetch";
import { Tables } from "~/server/database/common/Schema";
import { getSessionUser, isSameOriginRequest } from "~/server/service/auth";
import { HouseholdStatus } from "~/types/Household";
import { HouseHoldID, ResidentID } from "~/types/Ids";
import { UserRole } from "~/types/User";
import { generateUUID } from "~/types/UUID";
import { Err, Ok, Result } from "~/utils/result";
import { isValidPhoneNumber } from "~/utils/stringValidation";
import { isFutureDate, isValidDate } from "~/utils/time";

const HEAD = "Chủ hộ";

const ALLOWED_ROLES: string[] = [UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF];
export interface ResidentInput {
  name: string;
  phoneNumber: string;
  birthDate: string;
  relationship: string;
}

// Should be in an utils file but we dont have one for the database and making one is like out of scope lowk
/** Returns an error message, or null when the request may edit residents. */
async function checkAccess(sql: Tx, request: Request): Promise<string | null> {
  if (!isSameOriginRequest(request)) return "Yêu cầu không hợp lệ.";
  const session = await getSessionUser(sql, request);
  if (!session) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";

  return ALLOWED_ROLES.includes(session.user.role) ? null : "Bạn không có quyền quản lý cư dân.";
}

function parseInput(input: ResidentInput): Result<ResidentInput> {
  const name = String(input.name ?? "").trim();
  const phoneNumber = String(input.phoneNumber ?? "").trim();
  const birthDate = String(input.birthDate ?? "").trim();
  const relationship = String(input.relationship ?? "").trim();

  if (!name || name.length > 255) return Err("Họ tên không hợp lệ.");
  if (phoneNumber && !isValidPhoneNumber(phoneNumber)) return Err("Số điện thoại không hợp lệ.");
  if (!isValidDate(birthDate) || isFutureDate(birthDate)) return Err("Ngày sinh không hợp lệ.");

  return Ok({ name, phoneNumber, birthDate, relationship });
}

/** Locks the household row until the transaction ends, so its head can't change under us. */
const lockHousehold = (tx: Tx, id: HouseHoldID) =>
  getOne(tx, Tables.households, { id }, { forUpdate: true });

export async function addResidentForRequest(
  sql: Tx,
  request: Request,
  householdId: HouseHoldID,
  input: ResidentInput,
): Promise<Result> {
  const denied = await checkAccess(sql, request);
  if (denied) return Err(denied);

  const parsed = parseInput(input);
  if (!parsed.ok) return Err(parsed.error);
  const { name, phoneNumber, birthDate, relationship } = parsed.data;
  if (!relationship || relationship === HEAD) return Err("Quan hệ không hợp lệ.");

  try {
    return await withTransaction<Result>(sql, async (tx) => {
      // Lock the household so two requests can't both assign a head
      const household = await lockHousehold(tx, householdId);
      if (!household) return Err("Không tìm thấy hộ gia đình.");

      const residentId = generateUUID();
      await insertOne(tx, Tables.residents, {
        id: residentId,
        householdId,
        name,
        phoneNumber: phoneNumber || null,
        birthDate,
        relationship: household.headId ? relationship : HEAD,
      });

      if (!household.headId) {
        await updateOne(
          tx,
          Tables.households,
          { id: householdId },
          {
            headId: residentId,
            status: HouseholdStatus.ACTIVE,
          },
        );
      }
      return Ok();
    });
  } catch (error) {
    console.error("Add resident error:", error);
    return Err("Không thể thêm cư dân. Vui lòng thử lại.");
  }
}

export async function updateResidentForRequest(
  sql: Tx,
  request: Request,
  householdId: HouseHoldID,
  residentId: ResidentID,
  input: ResidentInput,
): Promise<Result> {
  const denied = await checkAccess(sql, request);
  if (denied) return Err(denied);

  const parsed = parseInput(input);
  if (!parsed.ok) return Err(parsed.error);
  const { name, phoneNumber, birthDate, relationship } = parsed.data;

  try {
    return await withTransaction<Result>(sql, async (tx) => {
      const household = await lockHousehold(tx, householdId);
      if (!household) return Err("Không tìm thấy cư dân.");

      const count = await updateMany(
        tx,
        Tables.residents,
        { id: residentId, householdId },
        {
          name,
          phoneNumber: phoneNumber || null,
          birthDate,
          // undefined = updateMany leaves the column unchanged
          relationship:
            household.headId === residentId
              ? HEAD
              : relationship && relationship !== HEAD
                ? relationship
                : undefined,
        },
      );
      return count ? Ok() : Err("Không tìm thấy cư dân.");
    });
  } catch (error) {
    console.error("Update resident error:", error);
    return Err("Không thể cập nhật cư dân. Vui lòng thử lại.");
  }
}

export async function removeResidentForRequest(
  sql: Tx,
  request: Request,
  householdId: HouseHoldID,
  residentId: ResidentID,
): Promise<Result> {
  const denied = await checkAccess(sql, request);
  if (denied) return Err(denied);

  try {
    return await withTransaction<Result>(sql, async (tx) => {
      const household = await lockHousehold(tx, householdId);

      const count = await deleteMany(tx, Tables.residents, { id: residentId, householdId });
      return count ? Ok() : Err("Không thể xóa cư dân này.");
    });
  } catch (error) {
    console.error("Remove resident error:", error);
    return Err("Không thể xóa cư dân. Vui lòng thử lại.");
  }
}
