import { action, query } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { getDb } from "~/server/database/common/DatabaseFetch";
import {
  createHouseholdForRequest,
  getHouseholdForRequest,
  getHouseholdsForRequest,
  type HouseholdView,
  type NewHousehold,
} from "~/server/service/households";
import { HouseHoldID } from "~/types/Ids";
import { Err, Result } from "~/utils/result";

export const getHouseholdsQuery = query(async (): Promise<Result<HouseholdView[]>> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return getHouseholdsForRequest(getDb(), event.request);
}, "households");

export const getHouseholdQuery = query(async (id: HouseHoldID): Promise<Result<HouseholdView>> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return getHouseholdForRequest(getDb(), event.request, id);
}, "household");

export const createHouseholdAction = action(async (input: NewHousehold): Promise<Result> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return createHouseholdForRequest(getDb(), event.request, input);
}, "createHousehold");
