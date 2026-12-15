import { ISODate, ISODateTime } from "~/utils/time";
import { Household } from "./Household";
import { HouseHoldID, FeeID, DonationID, DonationRecordID, PaymentID, UserID } from "./Ids";

export enum FeeStatus {
  PAID = "Đã đóng",
  PARTIAL = "Đóng một phần",
  OVERDUE = "Quá hạn",
  UNPAID = "Chưa đóng",
}

export interface Donation {
    donation_id: DonationID;
    name: string;
    start_date: ISODate;
    end_date?: ISODate;
}

export interface Fee {
    fee_id: FeeID;
    household_id: HouseHoldID;
    fee_name: string;
    amount_due: number;
    due_date: ISODate;
}   


export interface FeePayment {
  id: PaymentID;
  feeId: FeeID;
  amount: number;
  paymentDate: ISODateTime;

  recordedBy: UserID;    
}

export interface DonationRecord {
  id: DonationRecordID;
  DonationId: DonationID;
  householdId: HouseHoldID;
  amount: number;
  contributionDate: ISODateTime;
  recordedBy: UserID;     
}