import { action, query } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { getDb } from "~/server/database/common/DatabaseFetch";
import {
  createFeeForRequest,
  getFeesForRequest,
  type FeeView,
  type NewFee,
} from "~/server/service/fees";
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
