import { action, query } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { getDb } from "~/server/database/common/DatabaseFetch";
import {
  createFeeForRequest,
  createFeePayment,
  deleteFeeForRequest,
  deleteFeePaymentForRequest,
  getFeePayments,
  getFeesForRequest,
  NewFeePaymentDTO,
  type FeeView,
  type NewFee,
} from "~/server/service/fees";
import { FeeID, PaymentID } from "~/types/Ids";
import { FeePayment } from "~/types/Payments";
import { Err, type Result } from "~/utils/result";

export const getFeesQuery = query(async (): Promise<Result<FeeView[]>> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return getFeesForRequest(getDb(), event.request);
}, "fees");

export const createFeeAction = action(async (input: NewFee): Promise<Result> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return createFeeForRequest(getDb(), event.request, input);
}, "createFee");

export const getFeePaymentsQuery = query(async (id: FeeID): Promise<Result<FeePayment[]>> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return getFeePayments(getDb(), event.request, id);
}, "feePayments");

export const createFeePaymentAction = action(async (payment: NewFeePaymentDTO): Promise<Result> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return createFeePayment(getDb(), event.request, payment);
}, "createFeePayment");

export const deleteFeeAction = action(async (input: { feeId: FeeID }): Promise<Result> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return deleteFeeForRequest(getDb(), event.request, input);
}, "deleteFee");

export const deleteFeePaymentAction = action(
  async (input: { paymentId: PaymentID }): Promise<Result> => {
    "use server";
    const event = getRequestEvent();
    if (!event) return Err("No request event");
    return deleteFeePaymentForRequest(getDb(), event.request, input);
  },
  "deleteFeePayment",
);
