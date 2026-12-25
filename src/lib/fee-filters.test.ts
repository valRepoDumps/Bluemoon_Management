import { describe, expect, it } from "vitest";

import { type FeeView } from "~/server/service/fees";
import type { FeeID, HouseHoldID } from "~/types/Ids";
import { Quarter, getQuarterFromDate } from "~/utils/time";
// import { filterFees, getRemainingAmount, getAvailableYears } from "./fee-filters";
import { filterFees, getRemainingAmount, getAvailableYears } from "./fee-filters";
import { FeeStatus } from "~/types/Payments";
const makeFee = (overrides: Partial<FeeView> = {}): FeeView => ({
  id: "00000000-0000-0000-0000-000000000001" as FeeID,
  householdId: "00000000-0000-0000-0000-000000000010" as HouseHoldID,
  householdNumber: "1203",
  feeName: "Phí quản lý",
  amountDue: 850000,
  paidAmount: 0,
  dueDate: "2026-11-30",
  status: FeeStatus.UNPAID,
  ...overrides,
});

describe("getRemainingAmount", () => {
  it("computes remaining amount for unpaid, partial, overdue, and paid fees", () => {
    //53
    expect(getRemainingAmount(makeFee({ amountDue: 850000, paidAmount: 0 }))).toBe(850000);
    expect(getRemainingAmount(makeFee({ amountDue: 850000, paidAmount: 500000 }))).toBe(350000);
    expect(getRemainingAmount(makeFee({ amountDue: 850000, paidAmount: 850000 }))).toBe(0);
    expect(getRemainingAmount(makeFee({ amountDue: 850000, paidAmount: 900000 }))).toBe(0);
  });
});

describe("getQuarterFromDate", () => {
  it("maps months to Q1-Q4", () => {
    //54
    expect(getQuarterFromDate("2026-01-15")).toBe(Quarter.Q1);
    expect(getQuarterFromDate("2026-03-31")).toBe(Quarter.Q1);
    expect(getQuarterFromDate("2026-04-01")).toBe(Quarter.Q2);
    expect(getQuarterFromDate("2026-06-30")).toBe(Quarter.Q2);
    expect(getQuarterFromDate("2026-07-01")).toBe(Quarter.Q3);
    expect(getQuarterFromDate("2026-09-30")).toBe(Quarter.Q3);
    expect(getQuarterFromDate("2026-10-01")).toBe(Quarter.Q4);
    expect(getQuarterFromDate("2026-12-31")).toBe(Quarter.Q4);
  });

  it("returns null for invalid dates", () => {
    //55
    expect(getQuarterFromDate("")).toBeNull();
    expect(getQuarterFromDate("invalid")).toBeNull();
  });
});

describe("getAvailableYears", () => {
  it("returns unique years sorted descending", () => {
    //56
    const fees = [
      makeFee({ dueDate: "2025-12-31" }),
      makeFee({ dueDate: "2026-03-15" }),
      makeFee({ dueDate: "2026-11-30" }),
      makeFee({ dueDate: "2024-01-10" }),
    ];
    expect(getAvailableYears(fees)).toEqual(["2026", "2025", "2024"]);
  });
});

describe("filterFees", () => {
  const sampleFees: FeeView[] = [
    makeFee({
      id: "00000000-0000-0000-0000-000000000001" as FeeID,
      feeName: "Phí Q1 đã đóng",
      amountDue: 500000,
      paidAmount: 500000,
      dueDate: "2026-02-28",
      status: FeeStatus.PAID,
    }),
    makeFee({
      id: "00000000-0000-0000-0000-000000000002" as FeeID,
      feeName: "Phí Q2 đóng một phần",
      amountDue: 800000,
      paidAmount: 300000,
      dueDate: "2026-05-31",
      status: FeeStatus.PARTIAL,
    }),
    makeFee({
      id: "00000000-0000-0000-0000-000000000003" as FeeID,
      feeName: "Phí Q3 quá hạn",
      amountDue: 600000,
      paidAmount: 0,
      dueDate: "2026-08-31",
      status: FeeStatus.OVERDUE,
    }),
    makeFee({
      id: "00000000-0000-0000-0000-000000000004" as FeeID,
      feeName: "Phí Q4 chưa đóng",
      amountDue: 850000,
      paidAmount: 0,
      dueDate: "2026-12-31",
      status: FeeStatus.UNPAID,
    }),
    makeFee({
      id: "00000000-0000-0000-0000-000000000005" as FeeID,
      feeName: "Phí Q4 năm 2025 đã đóng",
      amountDue: 700000,
      paidAmount: 700000,
      dueDate: "2025-11-30",
      status: FeeStatus.PAID,
    }),
  ];

  it("returns all fees when all filters are ALL", () => {
    //57
    const result = filterFees(sampleFees, { quarter: "ALL", year: "ALL", status: "ALL" });
    expect(result).toHaveLength(5);
  });

  it("filters by quarter", () => {
    //58
    expect(filterFees(sampleFees, { quarter: Quarter.Q1, year: "ALL", status: "ALL" })).toHaveLength(1);
    expect(filterFees(sampleFees, { quarter: Quarter.Q2, year: "ALL", status: "ALL" })).toHaveLength(1);
    expect(filterFees(sampleFees, { quarter: Quarter.Q3, year: "ALL", status: "ALL" })).toHaveLength(1);
    expect(filterFees(sampleFees, { quarter: Quarter.Q4, year: "ALL", status: "ALL" })).toHaveLength(2);
  });

  it("filters by year", () => {
    //59
    expect(filterFees(sampleFees, { quarter: "ALL", year: "2025", status: "ALL" })).toHaveLength(1);
    expect(filterFees(sampleFees, { quarter: "ALL", year: "2026", status: "ALL" })).toHaveLength(4);
  });

  it("filters by PAID status", () => {
    //60
    const result = filterFees(sampleFees, { quarter: "ALL", year: "ALL", status: "PAID" });
    expect(result).toHaveLength(2);
    expect(result.every((f) => f.status === FeeStatus.PAID)).toBe(true);
  });

  it("filters by UNPAID_GROUP status (includes UNPAID, PARTIAL, OVERDUE)", () => {
    //61
    const result = filterFees(sampleFees, { quarter: "ALL", year: "ALL", status: "UNPAID_GROUP" });
    expect(result).toHaveLength(3);
    expect(result.map((f) => f.status)).toEqual([
      FeeStatus.PARTIAL,
      FeeStatus.OVERDUE,
      FeeStatus.UNPAID,
    ]);
  });

  it("combines quarter, year, and status filters", () => {
    //62
    const result = filterFees(sampleFees, { quarter: Quarter.Q4, year: "2026", status: "UNPAID_GROUP" });
    expect(result).toHaveLength(1);
    expect(result[0]?.feeName).toBe("Phí Q4 chưa đóng");
  });
});
