import { action, query } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { getDb } from "~/server/database/common/DatabaseFetch";
import {
  createContributionForRequest,
  getContributionsForRequest,
  type ContributionView,
  type NewContributionInput,
} from "~/server/service/contributions";
import { Err, type Result } from "~/utils/result";

export const getContributionsQuery = query(async (): Promise<Result<ContributionView[]>> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  try {
    return await getContributionsForRequest(getDb(), event.request);
  } catch (error) {
    console.error(
      "Get contributions query error:",
      error instanceof Error ? error.message : "Unknown error",
    );
    return Err("Không thể tải danh sách đóng góp. Vui lòng thử lại.");
  }
}, "contributions");

export const createContributionAction = action(
  async (input: NewContributionInput): Promise<Result> => {
    "use server";
    const event = getRequestEvent();
    if (!event) return Err("No request event");
    try {
      return await createContributionForRequest(getDb(), event.request, input);
    } catch (error) {
      console.error(
        "Create contribution action error:",
        error instanceof Error ? error.message : "Unknown error",
      );
      return Err("Không thể ghi nhận khoản đóng góp. Vui lòng thử lại.");
    }
  },
  "createContribution",
);
