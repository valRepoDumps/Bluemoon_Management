# Bluemoon Management System - UML Class Diagrams

These independently renderable Mermaid class diagrams document the fetched `main` snapshot at commit `6aa6aab`. Service and database modules are collections of exported functions, not runtime classes.

## Domain model

1. [User and Session](./diagrams/01-domain-user-session.mmd)
2. [Household and Resident](./diagrams/02-domain-household-resident.mmd)
3. [Fee and FeePayment](./diagrams/03-domain-fee-payment.mmd)
4. [Donation and DonationRecord](./diagrams/04-domain-donation-record.mmd)

## Modules

5. [Authentication Module](./diagrams/05-authentication-module.mmd)
6. [Household Module](./diagrams/06-household-module.mmd)
7. [Fee Module](./diagrams/07-fee-module.mmd)
8. [Donation and Contribution Module](./diagrams/08-donation-contribution-module.mmd)
9. [Database Module](./diagrams/09-database-module.mmd)

## Cross-diagram notes

- `Session.userId` refers to `User`. `Resident.householdId` refers to `Household`.
- `Fee.household_id` refers to `Household`; `FeePayment.feeId` refers to `Fee`; and `FeePayment.recordedBy` refers to `User`.
- `DonationRecord.donationId`, `householdId`, and `recordedBy` refer to `Donation`, `Household`, and `User`, respectively. Reference-only classes in the relevant domain diagrams point to the full definitions in the other diagrams.
- `Household.headId` is nullable and identifies at most one head resident per household. Household creation sets it to the initial resident; household listing only resolves a head when that ID belongs to the household. There is no database foreign-key constraint or reverse uniqueness rule.
- The public `Resident` interface omits `name`; the database row and `ResidentView` include it.
- In the domain model, `Donation.end_date?` is optional. `User.deletedAt`, `Household.headId`, and `Resident.phoneNumber` are nullable; the database `DonationDB.endDate` is nullable.
- `src/lib/fee-filters.ts` remains a separate helper module, not part of `FeeService`.
- `DatabaseFetch.updateOne` is the exported alias of `updateMany`.
- There is no UML inheritance. Services delegate to persistence and authentication helpers as shown; the `.mmd` files focus on the grouped domain and module types.
