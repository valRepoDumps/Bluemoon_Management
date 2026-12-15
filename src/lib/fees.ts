import { action, query } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { getDb } from "~/server/database/common/DatabaseFetch";
import {
  createFeeForRequest,
  createFeePayment,
  getFeePayments,
  getFeesForRequest,
  NewFeePaymentDTO,
  type FeeView,
  type NewFee,
} from "~/server/service/fees";
import { FeeID } from "~/types/Ids";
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
