
export enum HouseholdStatus {
  ACTIVE= "ACTIVE",
  VACANT = "VACANT"
};

import { ISODate } from "~/utils/time";
import { HouseHoldID, ResidentID } from "./Ids";

export interface Household {
  household_id: HouseHoldID;
  headId: ResidentID | null; // Foreign key linking to Resident.id (head of household)
  number: string; // Apartment / household number
  status: HouseholdStatus;
}

export interface Resident {
  resident_id: ResidentID; // Primary key & Foreign key linking to User.id per schema
  householdId: HouseHoldID; // Foreign key linking to Household.id
  phoneNumber: string | null;
  birthDate: ISODate; // YYYY-MM-DD
  relationship: string; // e.g., "Chủ hộ", "Vợ", "Con"
}