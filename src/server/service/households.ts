import type postgres from 'postgres';
import { getSessionUser } from '~/server/service/auth';
import type { Tx } from '~/server/database/seed-database-table';
import { isSameOriginRequest } from '~/server/service/auth';
import { generateUUID } from '~/types/UUID';
export async function createHouseholdForRequest(
  sql: postgres.Sql,
  request: Request,
  input: NewHousehold,
): Promise<{ ok: boolean; message: string }> {
  const fail = (message: string) => ({ ok: false, message });

  if (!isSameOriginRequest(request)) return fail("Yêu cầu không hợp lệ.");

  const session = await getSessionUser(sql, request);
  if (!session) return fail("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  if (!(["ADMIN", "MANAGER", "STAFF"] as string[]).includes(session.user.role)) {
    return fail("Bạn không có quyền thêm hộ gia đình.");
  }

  const number = String(input.number ?? "").trim();
  const headName = String(input.headName ?? "").trim();
  const headPhone = String(input.headPhone ?? "").trim();
  const headBirthDate = String(input.headBirthDate ?? "").trim();

  if (!number || number.length > 50 || !headName || headName.length > 255 || !headBirthDate) {
    return fail("Vui lòng nhập số căn hộ, tên chủ hộ và ngày sinh hợp lệ.");
  }
  if (headPhone && !/^[0-9+().\-\s]{7,20}$/.test(headPhone)) {
    return fail("Số điện thoại không hợp lệ.");
  }

  const date = new Date(`${headBirthDate}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== headBirthDate ||
    date.getTime() > Date.now()
  ) {
    return fail("Ngày sinh không hợp lệ.");
  }

  try {
    const existing = await sql`SELECT id FROM households WHERE number = ${number} LIMIT 1`;
    if (existing.length > 0) return fail("Số căn hộ này đã tồn tại.");

    const householdId = generateUUID();
    const residentId = generateUUID();

    await sql.begin(async (tx) => {
      await tx`
        INSERT INTO households (id, head_id, number, status)
        VALUES (${householdId}, ${residentId}, ${number}, 'ACTIVE')
      `;
      await tx`
        INSERT INTO residents (id, household_id, name, phone_number, birth_date, relationship)
        VALUES (${residentId}, ${householdId}, ${headName}, ${headPhone || null}, ${headBirthDate}, 'Chủ hộ')
      `;
    });

    return { ok: true, message: "Đã thêm hộ gia đình thành công." };
  } catch (error) {
    console.error("Create household error:", error);
    return fail("Không thể thêm hộ gia đình. Vui lòng thử lại.");
  }
}

/**
 * Service function to fetch households for a given request.
 * Throws an Error with message "Unauthenticated" when no valid session.
 */
export async function getHouseholdsForRequest(
  sql: Tx,
  request: Request,
): Promise<HouseholdView[]> {
  const session = await getSessionUser(sql, request);
  if (!session) {
    throw new Error('Unauthenticated');
  }

  const rows = await sql<Array<{
    household_id: string;
    number: string;
    status: string;
    head_id: string | null;
    resident_id: string | null;
    resident_name: string | null;
    phone_number: string | null;
    birth_date: string | null;
    relationship: string | null;
  }>>`
    SELECT
      h.id AS household_id,
      h.number,
      h.status,
      h.head_id,
      r.id AS resident_id,
      r.name AS resident_name,
      r.phone_number,
      TO_CHAR(r.birth_date, 'YYYY-MM-DD') AS birth_date,
      r.relationship
    FROM households h
    LEFT JOIN residents r ON r.household_id = h.id
    ORDER BY h.number, r.birth_date, r.id
  `;

  const byId = new Map<string, HouseholdView>();
  for (const row of rows) {
    let household = byId.get(row.household_id);
    if (!household) {
      household = {
        id: row.household_id,
        number: String(row.number),
        status: row.status,
        head: null,
        residents: [],
      };
      byId.set(row.household_id, household);
    }
    if (row.resident_id) {
      const resident: ResidentView = {
        id: row.resident_id,
        name: row.resident_name?.trim() || 'Chưa cập nhật tên',
        phoneNumber: row.phone_number,
        birthDate: row.birth_date ?? '',
        relationship: row.relationship ?? '',
      };
      household.residents.push(resident);
      if (row.head_id === row.resident_id) {
        household.head = resident;
      }
    }
  }
  return Array.from(byId.values());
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

