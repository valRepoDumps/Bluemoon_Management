import { query } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { getDb } from "~/server/database/common/DatabaseFetch";
import { getGeneralReport, type GeneralReport } from "~/server/service/reports";
import { Err, type Result } from "~/utils/result";

export const getGeneralReportQuery = query(async (): Promise<Result<GeneralReport>> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  try {
    return await getGeneralReport(getDb(), event.request);
  } catch (error) {
    console.error(
      "Get general report query error:",
      error instanceof Error ? error.message : "Unknown error",
    );
    return Err("Không thể tải dữ liệu báo cáo tổng quát. Vui lòng thử lại.");
  }
}, "generalReport");
