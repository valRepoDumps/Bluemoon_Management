import { getMany, type Tx } from "~/server/database/common/DatabaseFetch";
import { Tables } from "~/server/database/common/Schema";
import { getSessionUser } from "~/server/service/auth";
import { HouseholdStatus } from "~/types/Household";
import type { FeeID, HouseHoldID } from "~/types/Ids";
import { Err, Ok, type Result } from "~/utils/result";
import { getToday, isFutureDate, toDate } from "~/utils/time";

export interface HouseholdReportStats {
  totalHouseholds: number;
  activeHouseholds: number;
  vacantHouseholds: number;
  totalResidents: number;
  averageResidentsPerHousehold: number;
}

export interface FeeReportStats {
  totalFees: number;
  paidFees: number;
  partialFees: number;
  unpaidFees: number;
  overdueFees: number;
  totalAmountDue: number;
  totalPaidAmount: number;
  outstandingAmount: number;
  collectionRate: number;
}

export interface ContributionReportStats {
  totalCampaigns: number;
  activeCampaigns: number;
  totalTransactions: number;
  contributingHouseholds: number;
  totalAmount: number;
}

export interface MonthlyFinancialPoint {
  /** Format: YYYY-MM */
  month: string;
  feePayments: number;
  contributions: number;
}

export interface GeneralReport {
  generatedAt: string;
  households: HouseholdReportStats;
  fees: FeeReportStats;
  contributions: ContributionReportStats;
  monthlyFinancials: MonthlyFinancialPoint[];
}

function getLatestSixMonthKeys(): string[] {
  const now = new Date();
  const keys: string[] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    keys.push(d.toISOString().slice(0, 7));
  }
  return keys;
}

/**
 * Generates a general report covering households, residents,
 * fee collection statuses, voluntary contributions, and the latest 6 months
 * of financial activity using existing DatabaseFetch helpers.
 */
export async function getGeneralReport(
  sql: Tx,
  request: Request,
): Promise<Result<GeneralReport>> {
  const session = await getSessionUser(sql, request);
  if (!session) {
    return Err("Unauthenticated");
  }

  try {
    const [households, residents, fees, payments, donations, contributions] =
      await Promise.all([
        getMany(sql, Tables.households),
        getMany(sql, Tables.residents),
        getMany(sql, Tables.fees),
        getMany(sql, Tables.payments),
        getMany(sql, Tables.donations),
        getMany(sql, Tables.contributions),
      ]);

    const today = getToday();

    // 1. Household & resident statistics
    const totalHouseholds = households.length;
    let activeHouseholds = 0;
    let vacantHouseholds = 0;
    for (const h of households) {
      if (h.status === HouseholdStatus.ACTIVE) {
        activeHouseholds += 1;
      } else if (h.status === HouseholdStatus.VACANT) {
        vacantHouseholds += 1;
      }
    }
    const totalResidents = residents.length;
    const averageResidentsPerHousehold =
      totalHouseholds > 0
        ? Math.round((totalResidents / totalHouseholds) * 100) / 100
        : 0;

    // 2. Fee statistics (aggregate payment totals per feeId before evaluating statuses)
    const paidByFeeId = new Map<FeeID, number>();
    for (const payment of payments) {
      paidByFeeId.set(
        payment.feeId,
        (paidByFeeId.get(payment.feeId) ?? 0) + payment.amount,
      );
    }

    let paidFees = 0;
    let partialFees = 0;
    let unpaidFees = 0;
    let overdueFees = 0;
    let totalAmountDue = 0;
    let totalPaidAmount = 0;
    let outstandingAmount = 0;

    for (const fee of fees) {
      const dueDate = toDate(fee.dueDate);
      const paidAmount = paidByFeeId.get(fee.id) ?? 0;

      totalAmountDue += fee.amountDue;
      totalPaidAmount += paidAmount;
      outstandingAmount += Math.max(0, fee.amountDue - paidAmount);

      // Same status rules as getFeesForRequest in src/server/service/fees.ts
      if (paidAmount >= fee.amountDue) {
        paidFees += 1;
      } else if (!isFutureDate(dueDate)) {
        overdueFees += 1;
      } else if (paidAmount > 0) {
        partialFees += 1;
      } else {
        unpaidFees += 1;
      }
    }

    const collectionRate =
      totalAmountDue > 0
        ? Math.min(100, Math.round((totalPaidAmount / totalAmountDue) * 1000) / 10)
        : 0;

    // 3. Contribution statistics
    const totalCampaigns = donations.length;
    let activeCampaigns = 0;
    for (const donation of donations) {
      const startDate = toDate(donation.startDate);
      const endDate = donation.endDate ? toDate(donation.endDate) : null;
      if (startDate <= today && (!endDate || endDate >= today)) {
        activeCampaigns += 1;
      }
    }

    const totalTransactions = contributions.length;
    const contributingHouseholdIds = new Set<HouseHoldID>();
    let totalContributionAmount = 0;
    for (const contribution of contributions) {
      contributingHouseholdIds.add(contribution.householdId);
      totalContributionAmount += contribution.amount;
    }

    // 4. Monthly financial statistics (latest 6 months including current month)
    const monthKeys = getLatestSixMonthKeys();
    const monthMap = new Map<string, MonthlyFinancialPoint>(
      monthKeys.map((month) => [month, { month, feePayments: 0, contributions: 0 }]),
    );

    for (const payment of payments) {
      const key = payment.paymentDate.slice(0, 7);
      const point = monthMap.get(key);
      if (point) {
        point.feePayments += payment.amount;
      }
    }

    for (const contribution of contributions) {
      const key = contribution.contributionDate.slice(0, 7);
      const point = monthMap.get(key);
      if (point) {
        point.contributions += contribution.amount;
      }
    }

    return Ok({
      generatedAt: new Date().toISOString(),
      households: {
        totalHouseholds,
        activeHouseholds,
        vacantHouseholds,
        totalResidents,
        averageResidentsPerHousehold,
      },
      fees: {
        totalFees: fees.length,
        paidFees,
        partialFees,
        unpaidFees,
        overdueFees,
        totalAmountDue,
        totalPaidAmount,
        outstandingAmount,
        collectionRate,
      },
      contributions: {
        totalCampaigns,
        activeCampaigns,
        totalTransactions,
        contributingHouseholds: contributingHouseholdIds.size,
        totalAmount: totalContributionAmount,
      },
      monthlyFinancials: monthKeys.map((month) => monthMap.get(month)!),
    });
  } catch (error) {
    console.error("General report error:", error);
    return Err("Không thể tải dữ liệu báo cáo tổng quát. Vui lòng thử lại.");
  }
}
