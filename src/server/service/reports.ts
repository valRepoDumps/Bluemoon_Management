import { type Tx } from "~/server/database/common/DatabaseFetch";
import { getSessionUser } from "~/server/service/auth";
import { HouseholdStatus } from "~/types/Household";
import { Err, Ok, type Result } from "~/utils/result";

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

/**
 * Generates an aggregated general report covering households, residents,
 * fee collection statuses, voluntary contributions, and the latest 6 months
 * of financial activity.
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
    const [householdRows, residentRows, feeRows, contributionRows, monthlyRows] =
      await Promise.all([
        sql<{
          totalHouseholds: number;
          activeHouseholds: number;
          vacantHouseholds: number;
        }[]>`
          SELECT
            COUNT(*)::int AS "totalHouseholds",
            COUNT(*) FILTER (WHERE status = ${HouseholdStatus.ACTIVE})::int AS "activeHouseholds",
            COUNT(*) FILTER (WHERE status = ${HouseholdStatus.VACANT})::int AS "vacantHouseholds"
          FROM households
        `,

        sql<{ totalResidents: number }[]>`
          SELECT COUNT(*)::int AS "totalResidents"
          FROM residents
        `,

        sql<{
          totalFees: number;
          paidFees: number;
          partialFees: number;
          unpaidFees: number;
          overdueFees: number;
          totalAmountDue: number;
          totalPaidAmount: number;
          outstandingAmount: number;
        }[]>`
          WITH paid_per_fee AS (
            SELECT fee_id, SUM(amount) AS paid
            FROM payments
            GROUP BY fee_id
          )
          SELECT
            COUNT(*)::int AS "totalFees",
            COUNT(*) FILTER (
              WHERE COALESCE(p.paid, 0) >= f.amount_due
            )::int AS "paidFees",
            COUNT(*) FILTER (
              WHERE COALESCE(p.paid, 0) < f.amount_due
                AND f.due_date > CURRENT_DATE
                AND COALESCE(p.paid, 0) > 0
            )::int AS "partialFees",
            COUNT(*) FILTER (
              WHERE COALESCE(p.paid, 0) < f.amount_due
                AND f.due_date > CURRENT_DATE
                AND COALESCE(p.paid, 0) = 0
            )::int AS "unpaidFees",
            COUNT(*) FILTER (
              WHERE COALESCE(p.paid, 0) < f.amount_due
                AND f.due_date <= CURRENT_DATE
            )::int AS "overdueFees",
            COALESCE(SUM(f.amount_due), 0)::double precision AS "totalAmountDue",
            COALESCE(SUM(COALESCE(p.paid, 0)), 0)::double precision AS "totalPaidAmount",
            COALESCE(SUM(GREATEST(f.amount_due - COALESCE(p.paid, 0), 0)), 0)::double precision AS "outstandingAmount"
          FROM fees f
          LEFT JOIN paid_per_fee p ON p.fee_id = f.id
        `,

        sql<{
          totalCampaigns: number;
          activeCampaigns: number;
          totalTransactions: number;
          contributingHouseholds: number;
          totalAmount: number;
        }[]>`
          WITH campaign_stats AS (
            SELECT
              COUNT(*)::int AS total_campaigns,
              COUNT(*) FILTER (
                WHERE start_date <= CURRENT_DATE
                  AND (end_date IS NULL OR end_date >= CURRENT_DATE)
              )::int AS active_campaigns
            FROM donations
          ),
          contribution_stats AS (
            SELECT
              COUNT(*)::int AS total_transactions,
              COUNT(DISTINCT household_id)::int AS contributing_households,
              COALESCE(SUM(amount), 0)::double precision AS total_amount
            FROM contributions
          )
          SELECT
            ca.total_campaigns AS "totalCampaigns",
            ca.active_campaigns AS "activeCampaigns",
            co.total_transactions AS "totalTransactions",
            co.contributing_households AS "contributingHouseholds",
            co.total_amount AS "totalAmount"
          FROM campaign_stats ca
          CROSS JOIN contribution_stats co
        `,

        sql<{
          month: string;
          feePayments: number;
          contributions: number;
        }[]>`
          WITH months AS (
            SELECT generate_series(
              date_trunc('month', CURRENT_DATE) - interval '5 months',
              date_trunc('month', CURRENT_DATE),
              interval '1 month'
            )::date AS month
          ),
          monthly_payments AS (
            SELECT
              date_trunc('month', payment_date)::date AS month,
              COALESCE(SUM(amount), 0)::double precision AS total
            FROM payments
            WHERE payment_date >= date_trunc('month', CURRENT_DATE) - interval '5 months'
              AND payment_date < date_trunc('month', CURRENT_DATE) + interval '1 month'
            GROUP BY 1
          ),
          monthly_contributions AS (
            SELECT
              date_trunc('month', contribution_date)::date AS month,
              COALESCE(SUM(amount), 0)::double precision AS total
            FROM contributions
            WHERE contribution_date >= date_trunc('month', CURRENT_DATE) - interval '5 months'
              AND contribution_date < date_trunc('month', CURRENT_DATE) + interval '1 month'
            GROUP BY 1
          )
          SELECT
            to_char(m.month, 'YYYY-MM') AS month,
            COALESCE(mp.total, 0)::double precision AS "feePayments",
            COALESCE(mc.total, 0)::double precision AS contributions
          FROM months m
          LEFT JOIN monthly_payments mp ON mp.month = m.month
          LEFT JOIN monthly_contributions mc ON mc.month = m.month
          ORDER BY m.month ASC
        `,
      ]);

    const h = householdRows[0];
    const r = residentRows[0];
    const f = feeRows[0];
    const c = contributionRows[0];

    const totalHouseholds = Number(h?.totalHouseholds ?? 0);
    const totalResidents = Number(r?.totalResidents ?? 0);
    const averageResidentsPerHousehold =
      totalHouseholds > 0
        ? Math.round((totalResidents / totalHouseholds) * 100) / 100
        : 0;

    const totalAmountDue = Number(f?.totalAmountDue ?? 0);
    const totalPaidAmount = Number(f?.totalPaidAmount ?? 0);
    const outstandingAmount = Number(f?.outstandingAmount ?? 0);
    const collectionRate =
      totalAmountDue > 0
        ? Math.min(100, Math.round((totalPaidAmount / totalAmountDue) * 1000) / 10)
        : 0;

    return Ok({
      generatedAt: new Date().toISOString(),
      households: {
        totalHouseholds,
        activeHouseholds: Number(h?.activeHouseholds ?? 0),
        vacantHouseholds: Number(h?.vacantHouseholds ?? 0),
        totalResidents,
        averageResidentsPerHousehold,
      },
      fees: {
        totalFees: Number(f?.totalFees ?? 0),
        paidFees: Number(f?.paidFees ?? 0),
        partialFees: Number(f?.partialFees ?? 0),
        unpaidFees: Number(f?.unpaidFees ?? 0),
        overdueFees: Number(f?.overdueFees ?? 0),
        totalAmountDue,
        totalPaidAmount,
        outstandingAmount,
        collectionRate,
      },
      contributions: {
        totalCampaigns: Number(c?.totalCampaigns ?? 0),
        activeCampaigns: Number(c?.activeCampaigns ?? 0),
        totalTransactions: Number(c?.totalTransactions ?? 0),
        contributingHouseholds: Number(c?.contributingHouseholds ?? 0),
        totalAmount: Number(c?.totalAmount ?? 0),
      },
      monthlyFinancials: monthlyRows.map((row) => ({
        month: row.month,
        feePayments: Number(row.feePayments ?? 0),
        contributions: Number(row.contributions ?? 0),
      })),
    });
  } catch (error) {
    console.error("General report error:", error);
    return Err("Không thể tải dữ liệu báo cáo tổng quát. Vui lòng thử lại.");
  }
}
