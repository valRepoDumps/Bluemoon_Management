import { Household } from "./Household";
import { HouseHoldID, FeeID, DonationID, DonationRecordID, PaymentID } from "./Ids";
import { UserID } from "./Ids";
export enum FeeStatus {
  PAID = "Đã đóng",
  PARTIAL = "Đóng một phần",
  OVERDUE = "Quá hạn",
  UNPAID = "Chưa đóng",
}

export interface Donation {
    donation_id: DonationID;
    name: string;
    start_date: string;
    end_date?: string;
}

export interface Fee {
    fee_id: FeeID;
    household_id: HouseHoldID;
    fee_name: string;
    amount_due: number;
    due_date: string;
}   

export interface FeePayment {
  id: PaymentID;
  feeId: FeeID;
  amount: number;
  paymentDate: string;
  recordedBy: UserID;    
}

export interface DonationRecord {
  id: DonationRecordID;
  DonationId: DonationID;
  householdId: HouseHoldID;
  amount: number;
  contributionDate: string;
  recordedBy: UserID;     
}