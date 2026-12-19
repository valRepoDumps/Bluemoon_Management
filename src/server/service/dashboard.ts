import { DonationID, FeeID } from "~/types/Ids";
import { Err, Ok, Result } from "~/utils/result";
import { Tx } from "../database/common/DatabaseFetch";
import { getSessionUser } from "./auth";

export interface DashboardSummary {
  outstandingFees: {
    id: FeeID;
    householdNumber: number;
    feeName: string;
    amountDue: number;
    paidAmount: number;
    dueDate: string;
    overdue: boolean;
  }[];
  openDonations: { id: DonationID; name: string; endDate: string | null; collected: number }[];
  monthStats: { totalDue: number; totalPaid: number };
}

// one row per fee with its paid total; reused by two queries below
const paidPerFee = (sql: Tx) => sql`
  SELECT fee_id, SUM(amount) AS paid FROM payments GROUP BY fee_id`;

export async function getDashboardSummary(
  sql: Tx,
  request: Request,
): Promise<Result<DashboardSummary>> {
  const session = await getSessionUser(sql, request);
  if (!session) return Err("Unauthenticated");

  try {
    const [outstandingFees, openDonations, [monthStats]] = await Promise.all([
      sql<DashboardSummary["outstandingFees"]>`
        SELECT f.id, h.number AS "householdNumber", f.fee_name AS "feeName", f.amount_due AS "amountDue",
               to_char(f.due_date, 'YYYY-MM-DD') AS "dueDate",
               COALESCE(p.paid, 0)::int AS "paidAmount",
               f.due_date < CURRENT_DATE AS overdue
        FROM fees f
        JOIN households h ON h.id = f.household_id
        LEFT JOIN (${paidPerFee(sql)}) p ON p.fee_id = f.id
        WHERE COALESCE(p.paid, 0) < f.amount_due
        ORDER BY f.due_date, h.number
        LIMIT 10`,

      sql<DashboardSummary["openDonations"]>`
        SELECT d.id, d.name, to_char(d.end_date, 'YYYY-MM-DD') AS "endDate",
               COALESCE(SUM(c.amount), 0)::int AS collected
        FROM donations d
        LEFT JOIN contributions c ON c.donation_id = d.id
        WHERE d.start_date <= CURRENT_DATE
          AND (d.end_date IS NULL OR d.end_date >= CURRENT_DATE)
        GROUP BY d.id
        ORDER BY d.end_date NULLS LAST`,

      sql<DashboardSummary["monthStats"][]>`
        SELECT COALESCE(SUM(f.amount_due), 0)::int AS "totalDue",
               COALESCE(SUM(LEAST(COALESCE(p.paid, 0), f.amount_due)), 0)::int AS "totalPaid"
        FROM fees f
        LEFT JOIN (${paidPerFee(sql)}) p ON p.fee_id = f.id
        WHERE date_trunc('month', f.due_date) = date_trunc('month', CURRENT_DATE)`,
    ]);

    return Ok({ outstandingFees, openDonations, monthStats });
  } catch (error) {
    console.error("Dashboard summary error:", error);
    return Err("Không thể tải dữ liệu tổng quan. Vui lòng thử lại.");
  }
}
