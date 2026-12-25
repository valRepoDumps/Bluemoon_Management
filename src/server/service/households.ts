
import {
  deleteById,
  getMany,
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
import { isPositiveInteger, isValidPhoneNumber } from "~/utils/stringValidation";
import { isFutureDate, isValidDate, toDate } from "~/utils/time";
export async function setHeadOfHouseholdForRequest(
  sql: Tx,
  request: Request,
  householdId: HouseHoldID,
  newHead: ResidentID,
): Promise<Result> {
  if (!isSameOriginRequest(request)) return Err("Yêu cầu không hợp lệ.");
  const session = await getSessionUser(sql, request);
  if (!session) return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  const allowed: string[] = [UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF];
  if (!allowed.includes(session.user.role)) return Err("Bạn không có quyền đổi chủ hộ.");

  try {
    return await withTransaction<Result>(sql, async (tx) => {
      const household = await getOne(
        tx,
        Tables.households,
        { id: householdId },
        { forUpdate: true },
      );
      if (!household) return Err("Không tìm thấy hộ gia đình.");

      const count = await updateMany(
        tx,
        Tables.residents,
        { id: newHead, householdId },
        {
          relationship: "Chủ hộ",
        },
      );
      if (!count) return Err("Không tìm thấy cư dân.");

      if (household.headId && household.headId !== newHead) {
        await updateMany(
          tx,
          Tables.residents,
          { id: household.headId, householdId },
          {
            relationship: "Khác",
          },
        );
      }
      await updateOne(tx, Tables.households, { id: householdId }, { headId: newHead });
      return Ok();
    });
  } catch (error) {
    console.error("setHeadOfHousehold failed:", error);
    return Err("Đặt chủ hộ gia đình thất bại");
  }
}
export async function deleteHouseholdForRequest(
  sql: Tx,
  request: Request,
  input: HouseHoldID,
): Promise<Result> {
  const session = await getSessionUser(sql, request);
  if (!session) return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  if (
    !([UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF] as string[]).includes(session.user.role)
  ) {
    return Err("Bạn không có quyền xóa hộ gia đình.");
  }
  try {
    const ok = await deleteById(sql, "households", input);
    if (ok) {
      return Ok();
    } else {
      return Err("Xóa hộ gia đình thất bại");
    }
  } catch (error) {
    console.error("deleteHousehold failed:", error);
    return Err("Xóa hộ gia đình thất bại");
  }
}
export async function createHouseholdForRequest(
  sql: Tx,
  request: Request,
  input: NewHousehold,
): Promise<Result> {
  if (!isSameOriginRequest(request)) return Err("Yêu cầu không hợp lệ.");

  const session = await getSessionUser(sql, request);
  if (!session) return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  if (
    !([UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF] as string[]).includes(session.user.role)
  ) {
    return Err("Bạn không có quyền thêm hộ gia đình.");
  }

  const number = String(input.number ?? "").trim();
  const headName = String(input.headName ?? "").trim();
  const headPhone = String(input.headPhone ?? "").trim();
  const headBirthDate = String(input.headBirthDate ?? "").trim();

  // households.number is an INTEGER column, so it must be a whole number.
  if (
    !number ||
    number.length > 50 ||
    !isPositiveInteger(number) ||
    !headName ||
    headName.length > 255 ||
    !headBirthDate
  ) {
    return Err("Vui lòng nhập số căn hộ, tên chủ hộ và ngày sinh hợp lệ.");
  }
  if (headPhone && !isValidPhoneNumber(headPhone)) {
    return Err("Số điện thoại không hợp lệ.");
  }

  if (!isValidDate(headBirthDate) || isFutureDate(headBirthDate)) {
    return Err("Ngày sinh không hợp lệ.");
    //không hợp lệ vì nằm trong tương lai.
  }

  try {
    const apartmentNumber = Number(number);

    const existing = await getOne(sql, Tables.households, { number: apartmentNumber });
    if (existing) return Err("Số căn hộ này đã tồn tại.");

    const householdId = generateUUID();
    const residentId = generateUUID();

    await withTransaction(sql, async (tx) => {
      await insertOne(tx, Tables.households, {
        id: householdId,
        headId: residentId,
        number: apartmentNumber,
        status: HouseholdStatus.ACTIVE,
      });
      await insertOne(tx, Tables.residents, {
        id: residentId,
        householdId,
        name: headName,
        phoneNumber: headPhone || null,
        birthDate: headBirthDate,
        relationship: "Chủ hộ",
      });
    });

    return Ok();
  } catch (error) {
    console.error("Create household error:", error);
    return Err("Không thể thêm hộ gia đình. Vui lòng thử lại.");
  }
}

/**
 * Service function to fetch households for a given request.
 * Returns Err("Unauthenticated") when there is no valid session.
 */
export async function getHouseholdsForRequest(
  sql: Tx,
  request: Request,
): Promise<Result<HouseholdView[]>> {
  try{
    const session = await getSessionUser(sql, request);
    if (!session) {
      return Err("Unauthenticated");
    }

    const [households, residents] = await Promise.all([
      getMany(sql, Tables.households),
      getMany(sql, Tables.residents),
    ]);

    // Same ordering the old query had: households by number, residents by birth date then id.
    households.sort((a, b) => a.number - b.number);
    residents.sort((a, b) => a.birthDate.localeCompare(b.birthDate) || a.id.localeCompare(b.id));

    const views = new Map<string, HouseholdView>();
    for (const h of households) {
      views.set(h.id, {
        id: h.id,
        number: String(h.number),
        status: h.status,
        head: null,
        residents: [],
      });
    }

    const headIds = new Map(households.map((h) => [h.id, h.headId]));
    for (const r of residents) {
      const view = views.get(r.householdId);
      if (!view) continue;

      const resident: ResidentView = {
        id: r.id,
        name: r.name?.trim() || "Chưa cập nhật tên",
        phoneNumber: r.phoneNumber,
        // DATE columns come back as ISO timestamps; keep only YYYY-MM-DD.
        birthDate: toDate(r.birthDate),
        relationship: r.relationship,
      };
      view.residents.push(resident);
      if (headIds.get(r.householdId) === r.id) {
        view.head = resident;
      }
    }

    return Ok(Array.from(views.values()));
  }catch (error) {
    console.error("getHouseholds failed:", error);
    return Err("Không thể tải danh sách hộ gia đình. Vui lòng thử lại.");
  }
}
/**
 * Service function to fetch household for a given request with a given id.
 * Returns Err("Unauthenticated") when there is no valid session.
 */
export async function getHouseholdForRequest(
  sql: Tx,
  request: Request,
  id: HouseHoldID,
): Promise<Result<HouseholdView>> {
  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Unauthenticated");
  }
  const result = await sql<HouseholdView[]>`
    SELECT
      h.id,
      h.head_id AS "headId",
      h.number,
      h.status,
      CASE WHEN hr.id IS NULL THEN NULL ELSE
        json_build_object(
          'id', hr.id,
          'householdId', hr.household_id,
          'name', hr.name,
          'phoneNumber', hr.phone_number,
          'birthDate', hr.birth_date,
          'relationship', hr.relationship
        )
      END AS head,
      COALESCE(
        json_agg(
          json_build_object(
            'id', r.id,
            'householdId', r.household_id,
            'name', r.name,
            'phoneNumber', r.phone_number,
            'birthDate', r.birth_date,
            'relationship', r.relationship
          ) ORDER BY r.id
        ) FILTER (WHERE r.id IS NOT NULL),
        '[]'
      ) AS residents
    FROM households h
    LEFT JOIN residents hr ON hr.id = h.head_id
    LEFT JOIN residents r ON r.household_id = h.id
    WHERE h.id = ${id}
    GROUP BY h.id, hr.id;
  `;

  const household = result[0];
  if (!household) return Err("Không tìm thấy hộ gia đình!");

  return Ok(household);
}
/** Types used by both client and server */
export interface ResidentView {
  id: string;
  name: string;
  phoneNumber: string | null;
  birthDate: string;
  relationship: string;
}

export interface HouseholdView {
  id: string;
  number: string;
  status: string;
  head: ResidentView | null;
  residents: ResidentView[];
}

export interface NewHousehold {
  number: string;
  headName: string;
  headPhone: string;
  headBirthDate: string;
}
