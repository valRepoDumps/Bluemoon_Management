# Bluemoon Management System - Class and Interface Specification

This specification reflects the source fetched from `main` at `6aa6aab`. Services and persistence utilities are function modules; the interfaces and aliases below are compile-time shapes unless noted otherwise.

## 1. Identifiers, dates, and enums

- `UUID` (`src/types/UUID.ts`) is an alias for `string`. `generateUUID(): UUID` creates a random UUID; `isUUID(value: unknown): value is UUID` checks its format.
- `HouseHoldID`, `ResidentID`, `FeeID`, `DonationID`, `SessionID`, `UserID`, `PaymentID`, and `DonationRecordID` (`src/types/Ids.ts`) are all aliases for `UUID`.
- `ISODate` and `ISODateTime` (`src/utils/time.ts`) are aliases for `string`.
- `UserRole` (`src/types/User.ts`): `ADMIN`, `STAFF`, `MANAGER`.
- `HouseholdStatus` (`src/types/Household.ts`): `ACTIVE`, `VACANT`.
- `FeeStatus` (`src/types/Payments.ts`): `PAID`, `PARTIAL`, `OVERDUE`, `UNPAID`; fee status is calculated while building fee views, not stored in the schema.

## 2. Domain interfaces

### `User` and `Session`

- `User` (`src/types/User.ts`): `id: UserID`, `email: string`, `passwordHash: string`, `name: string`, `role: UserRole`, `createdAt: string`, `updatedAt: string`, `deletedAt: string | null`.
- `Session` (`src/types/Session.ts`): `id: SessionID`, `userId: UserID`, `token: string`, `createdAt: string`, `expiresAt: string`.
- Each session has a non-null `userId` foreign key to one user. A user can have multiple sessions.

### `Household` and `Resident`

- `Household` (`src/types/Household.ts`): `household_id: HouseHoldID`, `headId: ResidentID | null`, `number: string`, `status: HouseholdStatus`.
- `Resident` (`src/types/Household.ts`): `resident_id: ResidentID`, `householdId: HouseHoldID`, `phoneNumber: string | null`, `birthDate: ISODate`, `relationship: string`.
- `Resident` has no `name` attribute in this public interface. The database row and household view have a name.
- `headId` is a nullable pointer to at most one designated resident per household, but the schema does not declare a foreign-key constraint or a reverse uniqueness constraint. Household creation sets it to the initial resident ID; household listing resolves the head only when a resident with that ID is present in that household. The source does not establish a one-to-one relationship across all households and residents.
- `Resident.householdId` is a non-null foreign key to a household.

### `Fee`, `FeePayment`, `Donation`, and `DonationRecord`

- `Fee` (`src/types/Payments.ts`): `fee_id: FeeID`, `household_id: HouseHoldID`, `fee_name: string`, `amount_due: number`, `due_date: ISODate`.
- `FeePayment` (`src/types/Payments.ts`): `id: PaymentID`, `feeId: FeeID`, `amount: number`, `paymentDate: ISODateTime`, `recordedBy: UserID`.
- `Donation` (`src/types/Payments.ts`): `donation_id: DonationID`, `name: string`, `start_date: ISODate`, `end_date?: ISODate`. The end date is optional in this interface; the database column is nullable.
- `DonationRecord` (`src/types/Payments.ts`): `id: DonationRecordID`, `donationId: DonationID`, `householdId: HouseHoldID`, `amount: number`, `contributionDate: ISODateTime`, `recordedBy: UserID`.
- The schema declares non-null foreign keys from fees to households; payments to fees and users; and contributions to donations, households, and users.

## 3. Authentication module

### `SafeUser`, `AuthenticatedSession`, and `AuthActionResult<T>`

- Defined in `src/server/service/auth.ts`.
- `SafeUser`: `id: UUID`, `email: string`, `name: string`, `role: UserRole`; it omits password and soft-delete fields.
- `AuthenticatedSession`: `sessionId: UUID`, `user: SafeUser`.
- `AuthActionResult<T>` is `{ ok: true; data: T } | { ok: false; code: ErrorCode; status: number; message: string }`.

### `auth.ts` service operations

- `hashSessionToken(rawToken: string): string`: SHA-256 digest used for stored/query session tokens.
- `generateSessionToken(): string`: generates a cryptographically random session token.
- `parseSessionTokenFromRequest(request: Request): string | null`: reads and validates the session cookie.
- `buildSessionCookieHeader(rawToken: string, maxAgeSeconds?: number): string` and `buildClearedSessionCookieHeader(): string`: create active and clearing cookie values.
- `isSameOriginRequest(request: Request): boolean`: compares request origin/referer with the host when those headers are present.
- `loginUser(sql: Tx, email: string, password: string): Promise<AuthActionResult<{ user: SafeUser; rawToken: string; expiresAt: string }>>`.
- `getSessionUser(sql: Tx, request: Request): Promise<AuthenticatedSession | null>`.
- `logoutSession(sql: Tx, request: Request): Promise<void>`.
- `changeUserPassword(sql: Tx, params: { userId: UUID; currentPassword: string; newPassword: string; confirmPassword: string }): Promise<AuthActionResult<{ rawToken: string; expiresAt: string }>>`.
- Login normalizes and validates email, verifies the password, then stores a hash of the generated token. Password change validates confirmation and policy, verifies the current password, updates its hash, invalidates the user's sessions, and creates a replacement session in a transaction.

### Password modules

- `password-hash.ts`: `hashPassword(password: string): Promise<string>` and `verifyPassword(password: string, hash: string): Promise<boolean>` use bcrypt. `hashPasswordSync` and `verifyPasswordSync` are synchronous development-only helpers guarded by `assertNotProduction`.
- `password-policy.ts`: `PASSWORD_MIN_LENGTH = 8`, `PASSWORD_MAX_BYTES = 72`; `validatePasswordPolicy(password: string): PasswordValidationResult`.
- `PasswordValidationResult`: `valid: boolean`, `error?: string`. The policy requires a non-empty password with a letter and number, at least 8 characters, and at most 72 UTF-8 bytes.
- `AuthService` uses `PasswordHash` for hashing/verification and `PasswordPolicy` for password validation.

## 4. Household service

Defined in `src/server/service/households.ts`.

- `NewHousehold`: `number: string`, `headName: string`, `headPhone: string`, `headBirthDate: string`.
- `ResidentView`: `id: string`, `name: string`, `phoneNumber: string | null`, `birthDate: string`, `relationship: string`.
- `HouseholdView`: `id: string`, `number: string`, `status: string`, `head: ResidentView | null`, `residents: ResidentView[]`.
- `createHouseholdForRequest(sql: Tx, request: Request, input: NewHousehold): Promise<Result>` checks origin and session, requires ADMIN/MANAGER/STAFF, validates the household number, head details and date, rejects duplicate numbers, and inserts the household and initial resident in one transaction. `number` is supplied as a string but persisted as an integer.
- `getHouseholdsForRequest(sql: Tx, request: Request): Promise<Result<HouseholdView[]>>` requires a session, loads households and residents, sorts them, and returns the view projection.

## 5. Fee service and filtering helpers

### `fees.ts` service

Defined in `src/server/service/fees.ts`.

- `FeeView`: `id: FeeID`, `householdId: HouseHoldID`, `householdNumber: string`, `feeName: string`, `amountDue: number`, `paidAmount: number`, `dueDate: string`, `status: FeeStatus`.
- `NewFee`: `householdId: HouseHoldID`, `feeName: string`, `amountDue: string | number`, `dueDate: string`.
- `NewFeePaymentDTO` extends `Omit<Partial<FeePayment>, "id" | "recordedBy">`; its accepted fields are optional `feeId`, `amount`, and `paymentDate`.
- `createFeeForRequest(sql: Tx, request: Request, input: NewFee): Promise<Result>` checks same-origin, session, and ADMIN/MANAGER/STAFF role. It validates the household UUID, fee name, non-negative integer amount within the PostgreSQL integer range, and due date, then inserts the fee.
- `getFeesForRequest(sql: Tx, request: Request): Promise<Result<FeeView[]>>` requires a session, loads fees, households and payments, totals payments per fee, computes status, and sorts the views. Status precedence is fully paid, overdue, partial, then unpaid.
- `getFeePayments(sql: Tx, request: Request, feeId: FeeID): Promise<Result<FeePayment[]>>` requires a session and returns payment rows for the fee.
- `createFeePayment(sql: Tx, request: Request, newPayment: NewFeePaymentDTO): Promise<Result>` requires a session and checks that `feeId`, `amount`, and `paymentDate` are present. It derives `recordedBy` from the session and inserts a payment. Database constraints apply to positive amount and referenced fee/user.

### `src/lib/fee-filters.ts`

This helper module still exists in the inspected `main`; its functions are not part of `FeeService`.

- `Quarter`: `Q1`, `Q2`, `Q3`, `Q4`; `QuarterFilter = "ALL" | Quarter`; `StatusFilter = "ALL" | "PAID" | "UNPAID_GROUP"`.
- `FeeFilterOptions`: `quarter: QuarterFilter`, `year: string`, `status: StatusFilter`.
- `getRemainingAmount(fee: Pick<FeeView, "amountDue" | "paidAmount">): number`.
- `getQuarterFromDate(dueDate: string): Quarter | null`; `getYearFromDate(dueDate: string): string | null`.
- `getAvailableYears(fees: Pick<FeeView, "dueDate">[]): string[]`.
- `filterFees(fees: FeeView[], options: FeeFilterOptions): FeeView[]`.

## 6. Donation and contribution services

### `donations.ts`

- `NewDonationCampaign` (`src/server/service/donations.ts`): `name: string`, `startDate: string`, `endDate?: string`.
- `DeleteDonationCampaignInput`: `donationId: DonationID`.
- `ValidatedDonationCampaign` is `Pick<DonationDB, "name" | "startDate" | "endDate">`; `endDate` is nullable.
- `validateDonationCampaignInput(input: unknown): Result<ValidatedDonationCampaign>` trims and validates name and ISO dates; when both dates are supplied, the end cannot precede the start.
- `createDonationForRequest(sql: Tx, request: Request, input: NewDonationCampaign): Promise<Result>` checks same-origin, session and ADMIN/MANAGER/STAFF authorization, then inserts a campaign.
- `deleteDonationForRequest(sql: Tx, request: Request, input: DeleteDonationCampaignInput): Promise<Result>` checks origin, session, role and ID; transactionally prevents deleting a campaign with contributions before deleting it.
- `getDonationsForRequest(sql: Tx, request: Request): Promise<Result<Donation[]>>` requires a session and returns sorted campaigns mapped to the public `Donation` shape. It omits `end_date` when there is no end date.

### `contributions.ts`

- `NewContributionInput` (`src/server/service/contributions.ts`): `donationId: DonationID`, `householdId: HouseHoldID`, `amount: number | string`, `contributionDate: string`.
- `ContributionView`: `id: DonationRecordID`, `donationId: DonationID`, `donationName: string`, `householdId: HouseHoldID`, `householdNumber: string`, `amount: number`, `contributionDate: string`, `recordedBy: UserID`, `recordedByName: string`.
- `validateContributionInput(input: unknown): Result<ValidatedContribution>` validates UUIDs, a positive integer amount within the PostgreSQL integer range, and a valid date; it normalizes the date to an ISO timestamp. `ValidatedContribution` contains normalized `donationId`, `householdId`, `amount`, and `contributionDate`.
- `getContributionsForRequest(sql: Tx, request: Request): Promise<Result<ContributionView[]>>` requires a session and ADMIN/MANAGER/STAFF role, joins campaign, household, and recorder display names in memory, then sorts the views.
- `createContributionForRequest(sql: Tx, request: Request, input: NewContributionInput): Promise<Result>` checks same-origin, session and role, validates input and referenced campaign/household, then inserts the contribution with `recordedBy` set to the session user.

## 7. Database and shared result modules

### `Schema` and derived types (`src/server/database/common/Schema.ts`)

- `Col<T>`: `sql: string`, `_type: T` (type-only marker).
- `Schema` is the authoritative table/column definition for `users`, `sessions`, `households`, `residents`, `fees`, `payments`, `donations`, and `contributions`.
- `TableName`, `Row<K>`, `Tables`, `Columns`, and the `*DB` row aliases are derived from `Schema`.
- Schema nullability is explicit: `users.deletedAt`, `households.headId`, `residents.phoneNumber`, and `donations.endDate` are nullable. The other declared columns are non-null.
- `sessions.userId`, `residents.householdId`, `fees.householdId`, `payments.feeId`, `payments.recordedBy`, `contributions.donationId`, `contributions.householdId`, and `contributions.recordedBy` have foreign-key constraints. `households.headId` does not.
- The database row aliases use camelCase schema keys: `HouseholdDB.number` is `number` (unlike public `Household.number: string`), `ResidentDB` has a required `name` (omitted by public `Resident`), and `DonationDB.endDate` is `ISODate | null` (while public `Donation.end_date` is optional). `FeePaymentDB.recordedBy` and `DonationRecordDB.recordedBy` are UUIDs.

### `DatabaseFetch` (`src/server/database/common/DatabaseFetch.ts`)

- `Tx = postgres.Sql | postgres.TransactionSql`.
- `FetchFilter<K> = Partial<Row<K>>`; `Patch<K> = Partial<Omit<Row<K>, "id">>`.
- `InsertOptions`: `skipExisting?: boolean`.
- `getDb(): postgres.Sql`.
- `getMany<K>(sql: Tx, name: K, where?: FetchFilter<K>): Promise<Row<K>[]>`.
- `getOne<K>(sql: Tx, name: K, where: FetchFilter<K>): Promise<Row<K> | null>`.
- `insertMany<K>(sql: Tx, name: K, objects: Row<K>[], options?: InsertOptions): Promise<void>` and `insertOne<K>(sql: Tx, name: K, object: Row<K>, options?: InsertOptions): Promise<void>`.
- `updateMany<K>(sql: Tx, name: K, where: FetchFilter<K>, patch: Patch<K>): Promise<number>`; `updateOne` aliases `updateMany`.
- `updateById<K>(sql: Tx, name: K, id: UUID, patch: Patch<K>): Promise<boolean>`.
- `deleteMany<K>(sql: Tx, name: K, where: FetchFilter<K>): Promise<number>` and `deleteById<K>(sql: Tx, name: K, id: UUID): Promise<boolean>`.
- `upsertMany<K>(sql: Tx, name: K, objects: Row<K>[]): Promise<void>` and `upsertOne<K>(sql: Tx, name: K, object: Row<K>): Promise<void>`.
- `addRejectValueConstraint<K>(sql: Tx, name: K, field: keyof Row<K> & string, value: string, constraint: string): Promise<void>`.
- `dropConstraint(sql: Tx, name: TableName, constraint: string): Promise<void>`.
- `withTransaction<T>(sql: Tx, fn: (tx: Tx) => Promise<T>): Promise<T>`, `createTable(sql: Tx, name: TableName): Promise<void>`, and `createTables(): Promise<void>`.
- Equality filters are generated from schema fields; empty `where` clauses are rejected for update/delete operations. Generic database operations map camelCase object fields to snake_case SQL names.

### `Result<T, E>` and `ApiResponse<T>`

- `Result<T = void, E = string>` (`src/utils/result.ts`) is `{ ok: true; data: T } | { ok: false; error: E }`. `Ok()` / `Ok(data)` and `Err(error)` create results.
- `extractDataOrUndefined(result)` has an empty function body in the inspected source and is not specified as a working helper.
- `ApiResponse<T>` (`src/server/api/ApiResponse.ts`) is a runtime class with public `code: ErrorCode` and `data: T`, a constructor, and `toJSON(): { code: ErrorCode; data: T }`.
- `ErrorCodes` and `ErrorCode` (`src/server/api/ErrorCode.ts`) define the numeric API codes and their value union.
