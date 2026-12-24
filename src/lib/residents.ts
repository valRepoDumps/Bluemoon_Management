import { action } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { getDb } from "~/server/database/common/DatabaseFetch";
import {
  addResidentForRequest,
  removeResidentForRequest,
  updateResidentForRequest,
  type ResidentInput,
} from "~/server/service/residents";
import { HouseHoldID } from "~/types/Ids";
import { Err, Result } from "~/utils/result";

export const addResidentAction = action(
  async (householdId: HouseHoldID, input: ResidentInput): Promise<Result> => {
    "use server";
    const event = getRequestEvent();
    if (!event) return Err("No request event");
    return addResidentForRequest(getDb(), event.request, householdId, input);
  },
  "addResident",
);

export const updateResidentAction = action(
  async (householdId: HouseHoldID, residentId: string, input: ResidentInput): Promise<Result> => {
    "use server";
    const event = getRequestEvent();
    if (!event) return Err("No request event");
    return updateResidentForRequest(getDb(), event.request, householdId, residentId, input);
  },
  "updateResident",
);

export const removeResidentAction = action(
  async (householdId: HouseHoldID, residentId: string): Promise<Result> => {
    "use server";
    const event = getRequestEvent();
    if (!event) return Err("No request event");
    return removeResidentForRequest(getDb(), event.request, householdId, residentId);
  },
  "removeResident",
);
