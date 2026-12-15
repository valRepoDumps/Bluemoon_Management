import type { ContributionView } from "~/server/service/contributions";
import type { DonationID, HouseHoldID } from "~/types/Ids";
import type { ISODate } from "~/utils/time";

export interface ContributionFilterOptions {
  donationId: string; // "ALL" or DonationID
  householdId: string; // "ALL" or HouseHoldID
  fromDate: ISODate; // "" or YYYY-MM-DD
  toDate: ISODate; // "" or YYYY-MM-DD
}

export interface CampaignSummary {
  donationId: DonationID;
  donationName: string;
  totalAmount: number;
  transactionCount: number;
  participatingHouseholds: number;
}

export interface HouseholdSummary {
  householdId: HouseHoldID;
  householdNumber: string;
  totalAmount: number;
  transactionCount: number;
}

export interface HouseholdParticipation {
  householdId: HouseHoldID;
  householdNumber: string;
  participated: boolean;
  totalAmount: number;
  transactionCount: number;
}

/**
 * Filters contribution records by campaign, household, and date range without mutating input.
 */
export function filterContributions(
  contributions: readonly ContributionView[],
  options: ContributionFilterOptions,
): ContributionView[] {
  return contributions.filter((item) => {
    if (options.donationId !== "ALL" && item.donationId !== options.donationId) {
      return false;
    }
    if (options.householdId !== "ALL" && item.householdId !== options.householdId) {
      return false;
    }
    if (options.fromDate && item.contributionDate < options.fromDate) {
      return false;
    }
    if (options.toDate && item.contributionDate > options.toDate) {
      return false;
    }
    return true;
  });
}

/**
 * Aggregates total amount, transaction count, and participating households per campaign.
 */
export function summarizeByCampaign(
  contributions: readonly ContributionView[],
): CampaignSummary[] {
  const map = new Map<
    DonationID,
    {
      donationName: string;
      totalAmount: number;
      transactionCount: number;
      households: Set<HouseHoldID>;
    }
  >();

  for (const item of contributions) {
    const existing = map.get(item.donationId);
    if (existing) {
      existing.totalAmount += item.amount;
      existing.transactionCount += 1;
      existing.households.add(item.householdId);
    } else {
      map.set(item.donationId, {
        donationName: item.donationName,
        totalAmount: item.amount,
        transactionCount: 1,
        households: new Set([item.householdId]),
      });
    }
  }

  return Array.from(map.entries())
    .map(([donationId, data]) => ({
      donationId,
      donationName: data.donationName,
      totalAmount: data.totalAmount,
      transactionCount: data.transactionCount,
      participatingHouseholds: data.households.size,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount || a.donationName.localeCompare(b.donationName));
}

/**
 * Aggregates total amount and transaction count per household.
 */
export function summarizeByHousehold(
  contributions: readonly ContributionView[],
): HouseholdSummary[] {
  const map = new Map<
    HouseHoldID,
    { householdNumber: string; totalAmount: number; transactionCount: number }
  >();

  for (const item of contributions) {
    const existing = map.get(item.householdId);
    if (existing) {
      existing.totalAmount += item.amount;
      existing.transactionCount += 1;
    } else {
      map.set(item.householdId, {
        householdNumber: item.householdNumber,
        totalAmount: item.amount,
        transactionCount: 1,
      });
    }
  }

  return Array.from(map.entries())
    .map(([householdId, data]) => ({
      householdId,
      householdNumber: data.householdNumber,
      totalAmount: data.totalAmount,
      transactionCount: data.transactionCount,
    }))
    .sort((a, b) =>
      a.householdNumber.localeCompare(b.householdNumber, undefined, { numeric: true }),
    );
}

/**
 * Determines participation status of each household for a specific donation campaign.
 */
export function getCampaignParticipation(
  contributions: readonly ContributionView[],
  households: readonly { id: HouseHoldID; number: string | number }[],
  donationId: DonationID,
): HouseholdParticipation[] {
  const statsByHousehold = new Map<HouseHoldID, { totalAmount: number; transactionCount: number }>();

  for (const item of contributions) {
    if (item.donationId !== donationId) continue;
    const existing = statsByHousehold.get(item.householdId);
    if (existing) {
      existing.totalAmount += item.amount;
      existing.transactionCount += 1;
    } else {
      statsByHousehold.set(item.householdId, {
        totalAmount: item.amount,
        transactionCount: 1,
      });
    }
  }

  return households
    .map((h) => {
      const stats = statsByHousehold.get(h.id);
      return {
        householdId: h.id,
        householdNumber: String(h.number),
        participated: Boolean(stats && stats.transactionCount > 0),
        totalAmount: stats?.totalAmount ?? 0,
        transactionCount: stats?.transactionCount ?? 0,
      };
    })
    .sort((a, b) =>
      a.householdNumber.localeCompare(b.householdNumber, undefined, { numeric: true }),
    );
}
