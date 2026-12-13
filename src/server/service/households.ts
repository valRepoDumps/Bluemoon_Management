import {
  getMany,
  getOne,
  insertOne,
  updateById,
  withTransaction,
  type Tx,
} from "~/server/database/common/DatabaseFetch";
import { Tables } from "~/server/database/common/Schema";
import { getSessionUser, isSameOriginRequest } from "~/server/service/auth";
import { HouseholdStatus } from "~/types/Household";
import type { HouseHoldID, ResidentID } from "~/types/Ids";
import { UserRole } from "~/types/User";
import { generateUUID, isUUID } from "~/types/UUID";
import { Err, Ok, Result } from "~/utils/result";

const MAX_PG_INT = 2_147_483_647;
const ALLOWED_ROLES: string[] = [
  UserRole.ADMIN,
  UserRole.MANAGER,
  UserRole.STAFF,
];
const VALID_STATUSES = new Set<string>(Object.values(HouseholdStatus));

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

function validateBirthDate(birthDate: string): boolean {
  const date = new Date(`${birthDate}T00:00:00.000Z`);
  return !(
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== birthDate ||
    date.getTime() > Date.now()
  );
}

function validatePhone(phone: string): boolean {
  return !phone || /^[0-9+().\-\s]{7,20}$/.test(phone);
}

function parseApartmentNumber(raw: string): number | null {
  if (!raw || raw.length > 50 || !/^\d+$/.test(raw)) return null;
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > MAX_PG_INT) return null;
  return parsed;
}

export async function createHouseholdForRequest(
  sql: Tx,
  request: Request,
  input: NewHousehold,
): Promise<Result> {
  if (!isSameOriginRequest(request)) return Err("Yêu cầu không hợp lệ.");

  const session = await getSessionUser(sql, request);
  if (!session) return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  if (!ALLOWED_ROLES.includes(session.user.role)) {
    return Err("Bạn không có quyền thêm hộ gia đình.");
  }

  const number = String(input.number ?? "").trim();
  const headName = String(input.headName ?? "").trim();
  const headPhone = String(input.headPhone ?? "").trim();
  const headBirthDate = String(input.headBirthDate ?? "").trim();

  // households.number is an INTEGER column, so it must be a whole number.
  const apartmentNumber = parseApartmentNumber(number);
  if (
    apartmentNumber === null ||
    !headName ||
    headName.length > 255 ||
    !headBirthDate
  ) {
    return Err("Vui lòng nhập số căn hộ, tên chủ hộ và ngày sinh hợp lệ.");
  }
  if (!validatePhone(headPhone)) {
    return Err("Số điện thoại không hợp lệ.");
  }
  if (!validateBirthDate(headBirthDate)) {
    return Err("Ngày sinh không hợp lệ.");
  }

  try {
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
 * Validates and updates an existing household and its head resident information.
 */
export async function updateHouseholdForRequest(
  sql: Tx,
  request: Request,
  input: UpdateHousehold,
): Promise<Result> {
  if (!isSameOriginRequest(request)) return Err("Yêu cầu không hợp lệ.");

  const session = await getSessionUser(sql, request);
  if (!session) return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  if (!ALLOWED_ROLES.includes(session.user.role)) {
    return Err("Bạn không có quyền cập nhật hộ gia đình.");
  }

  const id = String(input.id ?? "").trim();
  const number = String(input.number ?? "").trim();
  const status = String(input.status ?? "").trim();
  const headName = String(input.headName ?? "").trim();
  const headPhone = String(input.headPhone ?? "").trim();
  const headBirthDate = String(input.headBirthDate ?? "").trim();

  if (!id || !isUUID(id)) {
    return Err("Hộ gia đình không hợp lệ.");
  }

  const apartmentNumber = parseApartmentNumber(number);
  if (apartmentNumber === null) {
    return Err("Vui lòng nhập số căn hộ hợp lệ.");
  }

  if (!VALID_STATUSES.has(status)) {
    return Err("Trạng thái hộ gia đình không hợp lệ.");
  }

  if (!validatePhone(headPhone)) {
    return Err("Số điện thoại không hợp lệ.");
  }

  try {
    const current = await getOne(sql, Tables.households, { id });
    if (!current) {
      return Err("Hộ gia đình không tồn tại.");
    }

    const duplicate = await getOne(sql, Tables.households, { number: apartmentNumber });
    if (duplicate && duplicate.id !== id) {
      return Err("Số căn hộ này đã tồn tại.");
    }

    const hasAnyHeadInput = Boolean(headName || headPhone || headBirthDate);
    const shouldUpsertHead = Boolean(current.headId) || hasAnyHeadInput;

    if (shouldUpsertHead) {
      if (!headName || headName.length > 255 || !headBirthDate) {
        return Err("Vui lòng nhập tên chủ hộ và ngày sinh hợp lệ.");
      }
      if (!validateBirthDate(headBirthDate)) {
        return Err("Ngày sinh không hợp lệ.");
      }
    }

    await withTransaction(sql, async (tx) => {
      let nextHeadId = current.headId;

      if (shouldUpsertHead) {
        if (current.headId) {
          await updateById(tx, Tables.residents, current.headId, {
            name: headName,
            phoneNumber: headPhone || null,
            birthDate: headBirthDate,
          });
        } else {
          const newHeadId = generateUUID();
          await insertOne(tx, Tables.residents, {
            id: newHeadId,
            householdId: id,
            name: headName,
            phoneNumber: headPhone || null,
            birthDate: headBirthDate,
            relationship: "Chủ hộ",
          });
          nextHeadId = newHeadId;
        }
      }

      await updateById(tx, Tables.households, id, {
        number: apartmentNumber,
        status: status as HouseholdStatus,
        headId: nextHeadId,
      });
    });

    return Ok();
  } catch (error) {
    console.error("Update household error:", error);
    return Err("Không thể cập nhật hộ gia đình. Vui lòng thử lại.");
  }
}

/**
 * Matches a household against a free-text search query (apartment number, code,
 * resident names, or phone numbers).
 */
export function matchesHouseholdSearch(household: HouseholdView, rawQuery: string): boolean {
  const query = normalizeSearch(rawQuery);
  if (!query) return true;

  const candidates: string[] = [
    household.number,
    `h${household.number}`,
    `phong ${household.number}`,
  ];

  if (household.head) {
    candidates.push(household.head.name);
    if (household.head.phoneNumber) candidates.push(household.head.phoneNumber);
  }
  for (const resident of household.residents) {
    candidates.push(resident.name);
    if (resident.phoneNumber) candidates.push(resident.phoneNumber);
  }

  return candidates.some((field) => normalizeSearch(field).includes(query));
}

/**
 * Service function to fetch households for a given request.
 * Returns Err("Unauthenticated") when there is no valid session.
 */
export async function getHouseholdsForRequest(
  sql: Tx,
  request: Request,
  search = "",
): Promise<Result<HouseholdView[]>> {
  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Unauthenticated");
  }

  try {
    const [households, residents] = await Promise.all([
      getMany(sql, Tables.households),
      getMany(sql, Tables.residents),
    ]);

    // Same ordering the old query had: households by number, residents by birth date then id.
    households.sort((a, b) => a.number - b.number);
    residents.sort(
      (a, b) => a.birthDate.localeCompare(b.birthDate) || a.id.localeCompare(b.id),
    );

    const views = new Map<HouseHoldID, HouseholdView>();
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
        birthDate: r.birthDate.slice(0, 10),
        relationship: r.relationship,
      };
      view.residents.push(resident);
      if (headIds.get(r.householdId) === r.id) {
        view.head = resident;
      }
    }

    const result = Array.from(views.values());
    const trimmed = String(search ?? "").trim();
    return Ok(trimmed ? result.filter((h) => matchesHouseholdSearch(h, trimmed)) : result);
  } catch (error) {
    console.error("Get households error:", error);
    return Err("Không thể tải danh sách hộ gia đình. Vui lòng thử lại.");
  }
}

/** Types used by both client and server */
export interface ResidentView {
  id: ResidentID;
  name: string;
  phoneNumber: string | null;
  birthDate: string;
  relationship: string;
}

export interface HouseholdView {
  id: HouseHoldID;
  number: string;
  status: HouseholdStatus;
  head: ResidentView | null;
  residents: ResidentView[];
}

export interface NewHousehold {
  number: string;
  headName: string;
  headPhone: string;
  headBirthDate: string;
}

export interface UpdateHousehold {
  id: HouseHoldID;
  number: string;
  status: HouseholdStatus;
  headName: string;
  headPhone: string;
  headBirthDate: string;
}