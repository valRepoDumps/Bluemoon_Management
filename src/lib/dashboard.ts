import { query } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { getDb } from "~/server/database/common/DatabaseFetch";
import { DashboardSummary, getDashboardSummary } from "~/server/service/dashboard";
import { Err, Result } from "~/utils/result";

export const getDashboardSummaryQuery = query(async (): Promise<Result<DashboardSummary>> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  return getDashboardSummary(getDb(), event.request);
}, "dashboard");
