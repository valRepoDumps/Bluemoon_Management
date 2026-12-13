import { action, query } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { getDb } from "~/server/database/common/DatabaseFetch";
import {
  createHouseholdForRequest,
  getHouseholdsForRequest,
  updateHouseholdForRequest,
  type HouseholdView,
  type NewHousehold,
  type UpdateHousehold,
} from "~/server/service/households";
import { Err, Result } from "~/utils/result";

export const getHouseholdsQuery = query(async (search = ""): Promise<Result<HouseholdView[]>> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return getHouseholdsForRequest(getDb(), event.request, search);
}, "households");

export const createHouseholdAction = action(async (input: NewHousehold): Promise<Result> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return createHouseholdForRequest(getDb(), event.request, input);
}, "createHousehold");

export const updateHouseholdAction = action(async (input: UpdateHousehold): Promise<Result> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return updateHouseholdForRequest(getDb(), event.request, input);
}, "updateHousehold");
