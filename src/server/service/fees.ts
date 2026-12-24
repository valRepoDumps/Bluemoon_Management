import {
  deleteById,
  getMany,
  getOne,
  insertOne,
  withTransaction,
  type Tx,
} from "~/server/database/common/DatabaseFetch";
import { Tables } from "~/server/database/common/Schema";
import { getSessionUser, isSameOriginRequest } from "~/server/service/auth";
import type { FeeID, HouseHoldID, PaymentID } from "~/types/Ids";
import { FeePayment, FeeStatus } from "~/types/Payments";
import { UserRole } from "~/types/User";
import { generateUUID, isUUID } from "~/types/UUID";
import { Err, Ok, type Result } from "~/utils/result";
import { isPositiveInteger } from "~/utils/stringValidation";
import { isFutureDate, isValidDate, toDate } from "~/utils/time";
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

/**
 * Deletes a fee. A fee with any payment (partial or full) cannot be deleted:
 * all of its payments have to be deleted first.
 */
export async function deleteFeeForRequest(
  sql: Tx,
  request: Request,
  input: { feeId: FeeID },
): Promise<Result> {
  if (!isSameOriginRequest(request)) return Err("Yêu cầu không hợp lệ.");

  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }
  if (!ALLOWED_ROLES.includes(session.user.role)) {
    return Err("Bạn không có quyền xóa khoản phí.");
  }

  const feeId = String(input.feeId ?? "").trim();
  if (!isUUID(feeId)) return Err("Khoản phí không hợp lệ.");

  try {
    return await withTransaction(sql, async (tx): Promise<Result> => {
      // Lock the fee so no payment can be added between the check and the delete.
      const fee = await getOne(tx, "fees", { id: feeId as FeeID }, { forUpdate: true });
      if (!fee) return Err("Khoản phí không tồn tại.");

      const payment = await getOne(tx, "payments", { feeId: feeId as FeeID });
      if (payment) {
        return Err("Khoản phí đã có thanh toán. Hãy xóa hết các lần thanh toán trước.");
      }

      await deleteById(tx, "fees", feeId as FeeID);
      return Ok();
    });
  } catch (error) {
    console.error("Delete fee error:", error);
    return Err("Không thể xóa khoản phí. Vui lòng thử lại.");
  }
}

/** Deletes a single payment record. The fee's paid amount and status are recomputed on read. */
export async function deleteFeePaymentForRequest(
  sql: Tx,
  request: Request,
  input: { paymentId: PaymentID },
): Promise<Result> {
  if (!isSameOriginRequest(request)) return Err("Yêu cầu không hợp lệ.");

  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }
  if (!ALLOWED_ROLES.includes(session.user.role)) {
    return Err("Bạn không có quyền xóa thanh toán.");
  }

  const paymentId = String(input.paymentId ?? "").trim();
  if (!isUUID(paymentId)) return Err("Thanh toán không hợp lệ.");

  try {
    const deleted = await deleteById(sql, "payments", paymentId as PaymentID);
    return deleted ? Ok() : Err("Thanh toán không tồn tại.");
  } catch (error) {
    console.error("Delete fee payment error:", error);
    return Err("Không thể xóa thanh toán. Vui lòng thử lại.");
  }
}
