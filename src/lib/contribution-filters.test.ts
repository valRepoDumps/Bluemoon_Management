import { describe, expect, it } from "vitest";
import {
  filterContributions,
  getCampaignParticipation,
  summarizeByCampaign,
  summarizeByHousehold,
} from "./contribution-filters";
import type { ContributionView } from "~/server/service/contributions";
import type { DonationID, DonationRecordID, HouseHoldID, UserID } from "~/types/Ids";

const d1 = "00000000-0000-0000-0000-000000000101" as DonationID;
const d2 = "00000000-0000-0000-0000-000000000102" as DonationID;
const h1 = "00000000-0000-0000-0000-000000000201" as HouseHoldID;
const h2 = "00000000-0000-0000-0000-000000000202" as HouseHoldID;
const h3 = "00000000-0000-0000-0000-000000000203" as HouseHoldID;
const u1 = "00000000-0000-0000-0000-000000000301" as UserID;

const sample: ContributionView[] = [
  {
    id: "00000000-0000-0000-0000-000000000001" as DonationRecordID,
    donationId: d1,
    donationName: "Quỹ vì người nghèo",
    householdId: h1,
    householdNumber: "1203",
    amount: 200000,
    contributionDate: "2026-10-15",
    recordedBy: u1,
    recordedByName: "Nguyễn Thị Hương",
  },
  {
    id: "00000000-0000-0000-0000-000000000002" as DonationRecordID,
    donationId: d1,
    donationName: "Quỹ vì người nghèo",
    householdId: h1,
    householdNumber: "1203",
    amount: 100000,
    contributionDate: "2026-10-20",
    recordedBy: u1,
    recordedByName: "Nguyễn Thị Hương",
  },
  {
    id: "00000000-0000-0000-0000-000000000003" as DonationRecordID,
    donationId: d2,
    donationName: "Quỹ khuyến học",
    householdId: h2,
    householdNumber: "1204",
    amount: 500000,
    contributionDate: "2026-11-18",
    recordedBy: u1,
    recordedByName: "Nguyễn Thị Hương",
  },
];

describe("filterContributions", () => {
  it("returns all items when no filter is active", () => {
    //87
    const result = filterContributions(sample, {
      donationId: "ALL",
      householdId: "ALL",
      fromDate: "",
      toDate: "",
    });
    expect(result).toHaveLength(3);
  });

  it("filters by campaign, household, and date range", () => {
    //88
    expect(
      filterContributions(sample, {
        donationId: d1,
        householdId: "ALL",
        fromDate: "",
        toDate: "",
      }),
    ).toHaveLength(2);

    expect(
      filterContributions(sample, {
        donationId: "ALL",
        householdId: h2,
        fromDate: "",
        toDate: "",
      }),
    ).toHaveLength(1);

    expect(
      filterContributions(sample, {
        donationId: d1,
        householdId: h1,
        fromDate: "2026-10-18",
        toDate: "2026-10-31",
      }),
    ).toHaveLength(1);
  });
});

describe("summarizeByCampaign & summarizeByHousehold", () => {
  it("sums multiple contributions per campaign and per household", () => {
    //89
    const byCampaign = summarizeByCampaign(sample);
    expect(byCampaign).toEqual([
      {
        donationId: d2,
        donationName: "Quỹ khuyến học",
        totalAmount: 500000,
        transactionCount: 1,
        participatingHouseholds: 1,
      },
      {
        donationId: d1,
        donationName: "Quỹ vì người nghèo",
        totalAmount: 300000,
        transactionCount: 2,
        participatingHouseholds: 1,
      },
    ]);

    const byHousehold = summarizeByHousehold(sample);
    expect(byHousehold).toEqual([
      {
        householdId: h1,
        householdNumber: "1203",
        totalAmount: 300000,
        transactionCount: 2,
      },
      {
        householdId: h2,
        householdNumber: "1204",
        totalAmount: 500000,
        transactionCount: 1,
      },
    ]);
  });
});

describe("getCampaignParticipation", () => {
  it("marks households as participated or not yet recorded for a campaign", () => {
    //90
    const participation = getCampaignParticipation(
      sample,
      [
        { id: h1, number: 1203 },
        { id: h2, number: 1204 },
        { id: h3, number: 1205 },
      ],
      d1,
    );

    expect(participation).toEqual([
      {
        householdId: h1,
        householdNumber: "1203",
        participated: true,
        totalAmount: 300000,
        transactionCount: 2,
      },
      {
        householdId: h2,
        householdNumber: "1204",
        participated: false,
        totalAmount: 0,
        transactionCount: 0,
      },
      {
        householdId: h3,
        householdNumber: "1205",
        participated: false,
        totalAmount: 0,
        transactionCount: 0,
      },
    ]);
  });
});
