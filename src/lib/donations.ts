import { action, query } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { getDb } from "~/server/database/common/DatabaseFetch";
import {
  createDonationForRequest,
  deleteDonationForRequest,
  getDonationsForRequest,
  type DeleteDonationCampaignInput,
  type NewDonationCampaign,
} from "~/server/service/donations";
import { Err, type Result } from "~/utils/result";
import type { Donation } from "~/types/Payments";

export const getDonationsQuery = query(async (): Promise<Result<Donation[]>> => {
  "use server";
  const event = getRequestEvent();
  if (!event) return Err("No request event");
  try {
    return await getDonationsForRequest(getDb(), event.request);
  } catch (error) {
    console.error(
      "Get donation campaigns query error:",
      error instanceof Error ? error.message : "Unknown error",
    );
    return Err("Không thể tải danh sách đợt đóng góp. Vui lòng thử lại.");
  }
}, "donations");

export const createDonationAction = action(
  async (input: NewDonationCampaign): Promise<Result> => {
    "use server";
    const event = getRequestEvent();
    if (!event) return Err("No request event");
    try {
      return await createDonationForRequest(getDb(), event.request, input);
    } catch (error) {
      console.error(
        "Create donation campaign action error:",
        error instanceof Error ? error.message : "Unknown error",
      );
      return Err("Không thể tạo đợt đóng góp. Vui lòng thử lại.");
    }
  },
  "createDonation",
);

export const deleteDonationAction = action(
  async (input: DeleteDonationCampaignInput): Promise<Result> => {
    "use server";
    const event = getRequestEvent();
    if (!event) return Err("No request event");
    try {
      return await deleteDonationForRequest(getDb(), event.request, input);
    } catch (error) {
      console.error(
        "Delete donation campaign action error:",
        error instanceof Error ? error.message : "Unknown error",
      );
      return Err("Không thể xóa đợt đóng góp. Vui lòng thử lại.");
    }
  },
  "deleteDonation",
);
