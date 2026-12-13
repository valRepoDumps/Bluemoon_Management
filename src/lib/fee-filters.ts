import type { FeeView } from "~/server/service/fees";
import { FeeStatus } from "~/types/Payments";

export enum Quarter {
  Q1 = "Q1",
  Q2 = "Q2",
  Q3 = "Q3",
  Q4 = "Q4",
}

export type QuarterFilter = "ALL" | Quarter;
export type StatusFilter = "ALL" | "PAID" | "UNPAID_GROUP";

export interface FeeFilterOptions {
  quarter: QuarterFilter;
  year: string; // "ALL" or 4-digit year e.g. "2026"
  status: StatusFilter;
}

/**
 * Calculates the remaining unpaid amount for a fee (never negative).
 */
export function getRemainingAmount(fee: Pick<FeeView, "amountDue" | "paidAmount">): number {
  return Math.max(0, fee.amountDue - fee.paidAmount);
}

/**
 * Extracts the calendar quarter (Q1-Q4) from a YYYY-MM-DD dueDate string.
 * Assumption: Because the database schema has no separate billing-period column,
 * `dueDate` is used as the basis for quarter classification.
 */
export function getQuarterFromDate(dueDate: string): Quarter | null {
  const parts = dueDate.split("-");
  if (parts.length < 2) return null;
  const month = Number(parts[1]);
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
 if (month <= 3) return Quarter.Q1;
if (month <= 6) return Quarter.Q2;
if (month <= 9) return Quarter.Q3;
return Quarter.Q4;
}

/**
 * Extracts the 4-digit year from a YYYY-MM-DD dueDate string.
 */
export function getYearFromDate(dueDate: string): string | null {
  const year = dueDate.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : null;
}

/**
 * Returns sorted unique years present in the fee list (descending).
 */
export function getAvailableYears(fees: Pick<FeeView, "dueDate">[]): string[] {
  const years = new Set<string>();
  for (const fee of fees) {
    const year = getYearFromDate(fee.dueDate);
    if (year) years.add(year);
  }
  return Array.from(years).sort((a, b) => b.localeCompare(a));
}

/**
 * Filters fees by quarter, year, and payment status group.
 * - PAID: only `FeeStatus.PAID`
 * - UNPAID_GROUP: `FeeStatus.UNPAID`, `FeeStatus.PARTIAL`, and `FeeStatus.OVERDUE`
 */
export function filterFees(fees: FeeView[], options: FeeFilterOptions): FeeView[] {
  return fees.filter((fee) => {
    if (options.quarter !== "ALL") {
      const quarter = getQuarterFromDate(fee.dueDate);
      if (quarter !== options.quarter) return false;
    }

    if (options.year !== "ALL") {
      const year = getYearFromDate(fee.dueDate);
      if (year !== options.year) return false;
    }

    if (options.status === "PAID") {
      if (fee.status !== FeeStatus.PAID) return false;
    } else if (options.status === "UNPAID_GROUP") {
      if (fee.status === FeeStatus.PAID) return false;
    }

    return true;
  });
}
