import { getMany, getOne, insertOne, type Tx } from "~/server/database/common/DatabaseFetch";
import { Tables } from "~/server/database/common/Schema";
import { getSessionUser, isSameOriginRequest } from "~/server/service/auth";
import type { FeeID, HouseHoldID } from "~/types/Ids";
import { FeePayment, FeeStatus } from "~/types/Payments";
import { UserRole } from "~/types/User";
import { generateUUID, isUUID } from "~/types/UUID";
import { Err, Ok, type Result } from "~/utils/result";
import { isPositiveInteger } from "~/utils/stringValidation";
import { isFutureDate, isValidDate, toDate } from "~/utils/time";
import type { Quarter } from "~/utils/time";
import { getQuarterFromDate, getYearFromDate } from "~/utils/time";

export { FeeStatus };

const MAX_PG_INT = 2_147_483_647;
const ALLOWED_ROLES: string[] = [UserRole.ADMIN, UserRole.MANAGER, UserRole.STAFF];

export interface FeeView {
  id: FeeID;
  householdId: HouseHoldID;
  householdNumber: string;
  feeName: string;
  amountDue: number;
  paidAmount: number;
  dueDate: string;
  status: FeeStatus;
}

export interface NewFee {
  householdId: HouseHoldID;
  feeName: string;
  amountDue: string | number;
  dueDate: string;
}


export type QuarterFilter = "ALL" | Quarter;
export type StatusFilter = "ALL" | "PAID" | "UNPAID_GROUP";

export interface FeeFilterOptions {
  quarter: QuarterFilter;
  year: string; // "ALL" or 4-digit year e.g. "2026"
  status: StatusFilter;
}

/**
 * Calculates the remaining unpaid amount for a fee (never negative).
 */
export function getRemainingAmount(fee: Pick<FeeView, "amountDue" | "paidAmount">): number {
  return Math.max(0, fee.amountDue - fee.paidAmount);
}

/**
 * Returns sorted unique years present in the fee list (descending).
 */
export function getAvailableYears(fees: Pick<FeeView, "dueDate">[]): string[] {
  const years = new Set<string>();
  for (const fee of fees) {
    const year = getYearFromDate(fee.dueDate);
    if (year) years.add(year);
  }
  return Array.from(years).sort((a, b) => b.localeCompare(a));
}

/**
 * Filters fees by quarter, year, and payment status group.
 * - PAID: only `FeeStatus.PAID`
 * - UNPAID_GROUP: `FeeStatus.UNPAID`, `FeeStatus.PARTIAL`, and `FeeStatus.OVERDUE`
 */
export function filterFees(fees: FeeView[], options: FeeFilterOptions): FeeView[] {
  return fees.filter((fee) => {
    if (options.quarter !== "ALL") {
      const quarter = getQuarterFromDate(fee.dueDate);
      if (quarter !== options.quarter) return false;
    }

    if (options.year !== "ALL") {
      const year = getYearFromDate(fee.dueDate);
      if (year !== options.year) return false;
    }

    if (options.status === "PAID") {
      if (fee.status !== FeeStatus.PAID) return false;
    } else if (options.status === "UNPAID_GROUP") {
      if (fee.status === FeeStatus.PAID) return false;
    }

    return true;
  });
}


/**
 * Validates and creates a new fee record for a household.
 */
export async function createFeeForRequest(
  sql: Tx,
  request: Request,
  input: NewFee,
): Promise<Result> {
  if (!isSameOriginRequest(request)) return Err("Yêu cầu không hợp lệ.");

  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }
  if (!ALLOWED_ROLES.includes(session.user.role)) {
    return Err("Bạn không có quyền thêm khoản phí.");
  }

  const householdId = String(input.householdId ?? "").trim();
  const feeName = String(input.feeName ?? "").trim();
  const rawAmount = String(input.amountDue ?? "").trim();
  const dueDate = String(input.dueDate ?? "").trim();

  if (!householdId || !isUUID(householdId)) {
    return Err("Vui lòng chọn hộ gia đình hợp lệ.");
  }

  if (!feeName || feeName.length > 255) {
    return Err("Vui lòng nhập tên khoản phí hợp lệ (tối đa 255 ký tự).");
  }

  if (!rawAmount || !isPositiveInteger(rawAmount)) {
    return Err("Số tiền phải đóng phải là số nguyên không âm.");
  }

  const amountDue = Number(rawAmount);
  if (!Number.isSafeInteger(amountDue) || amountDue < 0 || amountDue > MAX_PG_INT) {
    return Err("Số tiền phải đóng vượt quá giới hạn cho phép.");
  }

  if (!dueDate) {
    return Err("Vui lòng chọn hạn đóng.");
  }

  if (!isValidDate(dueDate)) {
    return Err("Hạn đóng không hợp lệ.");
  }

  try {
    const household = await getOne(sql, Tables.households, { id: householdId });
    if (!household) {
      return Err("Hộ gia đình không tồn tại.");
    }

    await insertOne(sql, Tables.fees, {
      id: generateUUID(),
      householdId,
      feeName,
      amountDue,
      dueDate,
    });

    return Ok();
  } catch (error) {
    console.error("Create fee error:", error);
    return Err("Không thể thêm khoản phí. Vui lòng thử lại.");
  }
}

/**
 * Lists all fee records along with household number, total paid amount, and computed status.
 */
export async function getFeesForRequest(sql: Tx, request: Request): Promise<Result<FeeView[]>> {
  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Unauthenticated");
  }

  try {
    const [fees, households, payments] = await Promise.all([
      getMany(sql, Tables.fees),
      getMany(sql, Tables.households),
      getMany(sql, Tables.payments),
    ]);

    const householdNumberById = new Map(households.map((h) => [h.id, String(h.number)]));

    const paidByFeeId = new Map<FeeID, number>();
    for (const payment of payments) {
      paidByFeeId.set(payment.feeId, (paidByFeeId.get(payment.feeId) ?? 0) + payment.amount);
    }

    const views: FeeView[] = fees.map((fee) => {
      const dueDate = toDate(fee.dueDate);
      const paidAmount = paidByFeeId.get(fee.id) ?? 0;

      let status: FeeStatus;
      if (paidAmount >= fee.amountDue) {
        status = FeeStatus.PAID;
      } else if (!isFutureDate(dueDate)) {
        status = FeeStatus.OVERDUE;
      } else if (paidAmount > 0) {
        status = FeeStatus.PARTIAL;
      } else {
        status = FeeStatus.UNPAID;
      }

      return {
        id: fee.id,
        householdId: fee.householdId,
        householdNumber: householdNumberById.get(fee.householdId) ?? "—",
        feeName: fee.feeName,
        amountDue: fee.amountDue,
        paidAmount,
        dueDate,
        status,
      };
    });

    views.sort(
      (a, b) =>
        b.dueDate.localeCompare(a.dueDate) ||
        a.householdNumber.localeCompare(b.householdNumber, undefined, { numeric: true }) ||
        a.feeName.localeCompare(b.feeName),
    );

    return Ok(views);
  } catch (error) {
    console.error("Get fees error:", error);
    return Err("Không thể tải danh sách khoản phí. Vui lòng thử lại.");
  }
}

export async function getFeePayments(
  sql: Tx,
  request: Request,
  feeId: FeeID,
): Promise<Result<FeePayment[]>> {
  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Unauthenticated");
  }
  try {
    const payments = await getMany(sql, "payments", { feeId: feeId });
    return Ok(
      payments.map((p) => {
        return {
          ...p,
        } satisfies FeePayment;
      }),
    );
  } catch (error) {
    console.error("Get fee payments error:", error);
    return Err("Không thể tải danh sách thanh toán. Vui lòng thử lại.");
  }
}

export interface NewFeePaymentDTO extends Omit<Partial<FeePayment>, "id" | "recordedBy"> {}
export async function createFeePayment(
  sql: Tx,
  request: Request,
  newPayment: NewFeePaymentDTO,
): Promise<Result> {
  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Unauthenticated");
  }

  const { feeId, amount, paymentDate } = newPayment;
  if (feeId === undefined) return Err("Missing fee ID.");
  if (amount === undefined) return Err("Missing payment amount.");
  if (paymentDate === undefined) return Err("Missing payment date.");

  try {
    await insertOne(sql, "payments", {
      id: generateUUID(),
      feeId,
      amount,
      paymentDate,
      recordedBy: session.user.id,
    });
    return Ok();
  } catch (error) {
    console.error("Create fee payments error:", error);
    return Err("Không thể tạo thanh toán. Vui lòng thử lại.");
  }
}
