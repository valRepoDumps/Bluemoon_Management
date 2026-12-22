import { insertOne, Tx, withTransaction } from "~/server/database/common/DatabaseFetch";
import { Tables } from "~/server/database/common/Schema";
import { getSessionUser, isSameOriginRequest } from "~/server/service/auth";
import { HouseholdStatus } from "~/types/Household";
import { HouseHoldID } from "~/types/Ids";
import { UserRole } from "~/types/User";
import { generateUUID } from "~/types/UUID";
import { Err, Ok, Result } from "~/utils/result";
import { isValidPhoneNumber } from "~/utils/stringValidation";
import { isFutureDate, isValidDate } from "~/utils/time";

const HEAD = "Chủ hộ";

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
  const allowed: string[] = [UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF];
  return allowed.includes(session.user.role) ? null : "Bạn không có quyền quản lý cư dân.";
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
    let found = false;
    await withTransaction(sql, async (tx) => {
      // Lock the household so two requests can't both assign a head
      const [household] = await tx<{ headId: string | null }[]>`
        SELECT head_id AS "headId" FROM households WHERE id = ${householdId} FOR UPDATE
      `;
      if (!household) return;
      found = true;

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
        await tx`
          UPDATE households
          SET head_id = ${residentId}, status = ${HouseholdStatus.ACTIVE}
          WHERE id = ${householdId}
        `;
      }
    });
    return found ? Ok() : Err("Không tìm thấy hộ gia đình.");
  } catch (error) {
    console.error("Add resident error:", error);
    return Err("Không thể thêm cư dân. Vui lòng thử lại.");
  }
}

export async function updateResidentForRequest(
  sql: Tx,
  request: Request,
  householdId: HouseHoldID,
  residentId: string,
  input: ResidentInput,
): Promise<Result> {
  const denied = await checkAccess(sql, request);
  if (denied) return Err(denied);

  const parsed = parseInput(input);
  if (!parsed.ok) return Err(parsed.error);
  const { name, phoneNumber, birthDate, relationship } = parsed.data;

  try {
    const rows = await sql`
      UPDATE residents r
      SET name = ${name},
          phone_number = ${phoneNumber || null},
          birth_date = ${birthDate}::date,
          relationship = CASE
            WHEN h.head_id = r.id THEN ${HEAD}
            WHEN ${relationship} IN ('', ${HEAD}) THEN r.relationship
            ELSE ${relationship}
          END
      FROM households h
      WHERE r.id = ${residentId}
        AND r.household_id = ${householdId}
        AND h.id = r.household_id
      RETURNING r.id
    `;
    return rows.length ? Ok() : Err("Không tìm thấy cư dân.");
  } catch (error) {
    console.error("Update resident error:", error);
    return Err("Không thể cập nhật cư dân. Vui lòng thử lại.");
  }
}

export async function removeResidentForRequest(
  sql: Tx,
  request: Request,
  householdId: HouseHoldID,
  residentId: string,
): Promise<Result> {
  const denied = await checkAccess(sql, request);
  if (denied) return Err(denied);

  try {
    const rows = await sql`
      DELETE FROM residents r
      USING households h
      WHERE r.id = ${residentId}
        AND r.household_id = ${householdId}
        AND h.id = r.household_id
        AND h.head_id IS DISTINCT FROM r.id
      RETURNING r.id
    `;
    return rows.length ? Ok() : Err("Không thể xóa cư dân này.");
  } catch (error) {
    console.error("Remove resident error:", error);
    return Err("Không thể xóa cư dân. Vui lòng thử lại.");
  }
}
