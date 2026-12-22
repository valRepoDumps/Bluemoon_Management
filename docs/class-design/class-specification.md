# Bluemoon Management System - Class and Interface Specification

## 1. System overview

The project is a SolidStart/TypeScript application for managing an apartment complex. Its implemented layers are:

- **Presentation/UI**: Solid components and file-based routes under `src/routes/` and reusable components under `src/components/`.
- **SolidStart server/client adapters**: `src/lib/` exports queries and actions that bridge UI events to server services.
- **Business services**: `src/server/service/` validates requests, applies authorization and business rules, and coordinates database operations.
- **Persistence**: `src/server/database/common/` declares the PostgreSQL schema and provides generic CRUD/transaction helpers.
- **Domain/API types**: `src/types/` contains entity interfaces, enums, ID aliases, and UUID helpers.
- **Result and response types**: `src/utils/result.ts`, `src/server/api/ApiResponse.ts`, and `src/server/api/ErrorCode.ts`.

There are few runtime TypeScript classes: `ApiResponse<T>` is the main application class. Password components, pages, services, and schema utilities are mainly functions or interfaces.

## 2. Identifiers and enums

### `UUID`
- **Kind**: type alias.
- **Source**: `src/types/UUID.ts`
- **Type**: `string`.
- **Functions**:
  - `generateUUID(): UUID` - calls `crypto.randomUUID()`.
  - `isUUID(value: unknown): value is UUID` - validates UUID format.

### ID aliases
- **Kind**: type aliases in `src/types/Ids.ts`.
- `HouseHoldID`, `ResidentID`, `FeeID`, `DonationID`, `SessionID`, `UserID`, `PaymentID`, `DonationRecordID`.
- All aliases resolve to `UUID`.

### `UserRole`
- **Kind**: enum.
- **Source**: `src/types/User.ts`
- **Values**: `ADMIN = "ADMIN"`, `STAFF = "STAFF"`, `MANAGER = "MANAGER"`.

### `HouseholdStatus`
- **Kind**: enum.
- **Source**: `src/types/Household.ts`
- **Values**: `ACTIVE = "ACTIVE"`, `VACANT = "VACANT"`.

### `FeeStatus`
- **Kind**: enum.
- **Source**: `src/types/Payments.ts`
- **Values**: `PAID = "Đã đóng"`, `PARTIAL = "Đóng một phần"`, `OVERDUE = "Quá hạn"`, `UNPAID = "Chưa đóng"`.
- Fee status is computed in `getFeesForRequest`; it is not stored in the database.

### `Quarter`
- **Kind**: enum.
- **Source**: `src/lib/fee-filters.ts`
- **Values**: `Q1`, `Q2`, `Q3`, `Q4`.

### `QuarterFilter` and `StatusFilter`
- **Kind**: type aliases.
- `QuarterFilter = "ALL" | Quarter`
- `StatusFilter = "ALL" | "PAID" | "UNPAID_GROUP"`

## 3. Domain interfaces

### `User`
- **Source**: `src/types/User.ts`
- **Purpose**: Represents an application user.
- **Attributes**:
  - `id: UserID`
  - `email: string`
  - `passwordHash: string`
  - `name: string`
  - `role: UserRole`
  - `createdAt: string`
  - `updatedAt: string`
  - `deletedAt: string | null`
- **Relationships**: Has many sessions; can record payments and contributions.

### `SafeUser`
- **Source**: `src/server/service/auth.ts`
- **Purpose**: Exposes non-secret user fields after authentication.
- **Attributes**: `id`, `email`, `name`, `role`.
- **Relationship**: Contained by `AuthenticatedSession`.

### `AuthenticatedSession`
- **Source**: `src/server/service/auth.ts`
- **Attributes**: `sessionId: UUID`, `user: SafeUser`.
- **Purpose**: Result of successful session lookup.

### `Session`
- **Source**: `src/types/Session.ts`
- **Attributes**: `id: SessionID`, `userId: UserID`, `token: string`, `createdAt: string`, `expiresAt: string`.
- **Relationship**: One session belongs to one user.

### `Household`
- **Source**: `src/types/Household.ts`
- **Purpose**: Domain representation of a household/apartment.
- **Attributes**: `household_id: HouseHoldID`, `headId: ResidentID | null`, `number: string`, `status: HouseholdStatus`.
- **Relationships**: One household can contain many residents, fees, and donation records.

### `Resident`
- **Source**: `src/types/Household.ts`
- **Attributes**: `resident_id: ResidentID`, `householdId: HouseHoldID`, `phoneNumber: string | null`, `birthDate: string`, `relationship: string`.
- **Purpose**: Represents a person living in a household.

### `HouseholdView`
- **Source**: `src/server/service/households.ts`
- **Purpose**: UI projection combining a household with its head and residents.
- **Attributes**: `id: string`, `number: string`, `status: string`, `head: ResidentView | null`, `residents: ResidentView[]`.

### `ResidentView`
- **Source**: `src/server/service/households.ts`
- **Attributes**: `id: string`, `name: string`, `phoneNumber: string | null`, `birthDate: string`, `relationship: string`.

### `NewHousehold`
- **Source**: `src/server/service/households.ts`
- **Purpose**: Input for creating a household and its initial head resident.
- **Attributes**: `number: string`, `headName: string`, `headPhone: string`, `headBirthDate: string`.

### `Donation`
- **Source**: `src/types/Payments.ts`
- **Attributes**: `donation_id: DonationID`, `name: string`, `start_date: string`, `end_date?: string`.

### `Fee`
- **Source**: `src/types/Payments.ts`
- **Attributes**: `fee_id: FeeID`, `household_id: HouseHoldID`, `fee_name: string`, `amount_due: number`, `due_date: string`.

### `FeePayment`
- **Source**: `src/types/Payments.ts`
- **Attributes**: `id: PaymentID`, `feeId: FeeID`, `amount: number`, `paymentDate: string`, `recordedBy: number`.
- **Note**: The interface's `recordedBy` is `number`, while the database row and seed use `UUID`.
- **Implementation status**: There is no `createFeePayment()` function or SolidStart fee-payment action in the current source. Payment creation is not implemented outside seed data.

### `DonationRecord`
- **Source**: `src/types/Payments.ts`
- **Attributes**: `id: DonationRecordID`, `DonationId: DonationID`, `householdId: HouseHoldID`, `amount: number`, `contributionDate: string`, `recordedBy: number`.
- **Notes**: `DonationId` uses uppercase D; database/type-derived code uses `donationId`. `recordedBy` uses `number` in this interface but `UUID` in database rows.
- **Implementation status**: There is no `createContributionForRequest()` function or SolidStart contribution action in the current source. The campaign deletion service only reads an existing contribution to prevent deleting a campaign that already has records.

### `FeeView`
- **Source**: `src/server/service/fees.ts`
- **Purpose**: UI projection combining fee, household number, paid total, and status.
- **Attributes**: `id: FeeID`, `householdId: HouseHoldID`, `householdNumber: string`, `feeName: string`, `amountDue: number`, `paidAmount: number`, `dueDate: string`, `status: FeeStatus`.

### `NewFee`
- **Source**: `src/server/service/fees.ts`
- **Attributes**: `householdId: HouseHoldID`, `feeName: string`, `amountDue: string | number`, `dueDate: string`.

### `NewDonationCampaign`
- **Source**: `src/server/service/donations.ts`
- **Attributes**: `name: string`, `startDate: string`, `endDate?: string`.

### `DeleteDonationCampaignInput`
- **Source**: `src/server/service/donations.ts`
- **Attribute**: `donationId: DonationID`.

## 4. Result, API, and authentication types

### `Result<T, E>`
- **Source**: `src/utils/result.ts`
- **Kind**: discriminated union.
- Success: `{ ok: true; data: T }`.
- Failure: `{ ok: false; error: E }`.
- Helpers: `Ok()` overload, `Ok(data)`, `Err(error)`.
- `extractDataOrUndefined(result: Result)` is exported but currently has no implementation body and therefore returns no value. It should not be documented as a working data extraction helper.

### `AuthActionResult<T>`
- **Source**: `src/server/service/auth.ts`
- **Kind**: union.
- Success includes `ok: true`, `data: T`.
- Failure includes `ok: false`, `code: ErrorCode`, `status: number`, `message: string`.

### `ServerAuthResult<T>`
- **Source**: `src/lib/auth.ts`
- **Purpose**: HTTP-style response returned by client/server auth adapters.
- **Attributes**: `ok: boolean`, `status: number`, `body: { code: ErrorCode; data: T & { message?: string } }`.

### `ErrorCodes`
- **Source**: `src/server/api/ErrorCode.ts`
- **Kind**: readonly const object.
- Values are numeric codes from `1000` to `9999`.
- `ErrorCode` is the derived union of object values.

### `ApiResponse<T>`
- **Source**: `src/server/api/ApiResponse.ts`
- **Kind**: real generic class.
- **Attributes**:
  - `code: ErrorCode` - public due to constructor parameter property.
  - `data: T` - public due to constructor parameter property.
- **Operations**:
  - `constructor(code: ErrorCode, data: T)`
  - `toJSON(): { code: ErrorCode; data: T }`
- **Relationships**: Generic wrapper for `seed.ts` HTTP response data; depends on `ErrorCode`.

### `PasswordValidationResult`
- **Source**: `src/server/service/password-policy.ts`
- **Attributes**: `valid: boolean`, `error?: string`.

### `FeeFilterOptions`
- **Source**: `src/lib/fee-filters.ts`
- **Attributes**: `quarter: QuarterFilter`, `year: string`, `status: StatusFilter`.

## 5. Database schema and derived types

### `Col<T>`
- **Source**: `src/server/database/common/Schema.ts`
- **Purpose**: Associates a TypeScript type with a PostgreSQL column definition.
- **Attributes**: `sql: string`, `_type: T` (type marker).

### `Schema`
- **Source**: `src/server/database/common/Schema.ts`
- **Kind**: const object.
- **Purpose**: The authoritative in-code table and column definitions.
- Tables: `users`, `sessions`, `households`, `residents`, `fees`, `payments`, `donations`, `contributions`.
- **Operations**:
  - `snake(s: string): string`
  - derived `Tables`, `Columns`, `TableName`, `Row<K>`, and database-row aliases.

### Derived database row aliases
- `UserDB`
- `SessionDB`
- `HouseholdDB`
- `ResidentDB`
- `FeeDB`
- `FeePaymentDB`
- `DonationDB`
- `DonationRecordDB`
- **Purpose**: Compile-time `Row<K>` projections of `Schema`.

### `DatabaseFetch` module
- **Source**: `src/server/database/common/DatabaseFetch.ts`
- **Purpose**: Generic PostgreSQL CRUD, transaction, constraint, and table-creation utilities.
- **Important types**:
  - `Tx = postgres.Sql | postgres.TransactionSql`
  - `FetchFilter<K> = Partial<Row<K>>`
  - `Patch<K> = Partial<Omit<Row<K>, "id">>`
  - `InsertOptions { skipExisting?: boolean }`
- **Operations**:
  - `getDb(): postgres.Sql`
  - `getMany(sql: Tx, name: K, where?: FetchFilter<K>): Promise<Row<K>[]`
  - `getOne(sql: Tx, name: K, where: FetchFilter<K>): Promise<Row<K>|null>`
  - `insertMany(sql, name, objects, options?): Promise<void>`
  - `insertOne(sql, name, object, options?): Promise<void>`
  - `updateMany(sql, name, where, patch): Promise<number>`
  - `updateOne(sql, name, where, patch): Promise<number>`
  - `updateById(sql, name, id, patch): Promise<boolean>`
  - `deleteMany(sql, name, where): Promise<number>`
  - `deleteById(sql, name, id): Promise<boolean>`
  - `addRejectValueConstraint(sql, name, field, value, constraint): Promise<void>`
  - `dropConstraint(sql, name, constraint): Promise<void>`
  - `withTransaction<T>(sql, fn): Promise<T>`
  - `createTable(sql, name): Promise<void>`
  - `createTables(): Promise<void>`

### Seed modules
- `mockDatabase` in `src/server/database/placeholder-data/placeholder-data.ts` collects all mock tables.
- `seed-database-table.ts` exports `seedUsers`, `seedSessions`, `seedHouseholds`, `seedResidents`, `seedFees`, `seedFeePayments`, `seedDonations`, and `seedDonationRecords`. Each creates one table and inserts rows with conflict-on-ID skipping.
- `src/routes/api/seed.ts` exposes `GET()` and invokes all seed functions inside an advisory-lock transaction.

## 6. Authentication service

### `auth.ts` module
- **Source**: `src/server/service/auth.ts`
- **Responsibility**: Login, logout, session resolution, password rotation, cookie parsing, and origin validation.
- **Operations**:
  - `hashSessionToken(rawToken: string): string`
  - `generateSessionToken(): string`
  - `parseSessionTokenFromRequest(request: Request): string | null`
  - `buildSessionCookieHeader(rawToken: string, maxAgeSeconds?: number): string`
  - `buildClearedSessionCookieHeader(): string`
  - `isSameOriginRequest(request: Request): boolean`
  - `loginUser(sql: Tx, email: string, password: string): Promise<AuthActionResult<{ user: SafeUser; rawToken: string; expiresAt: string }>>`
  - `getSessionUser(sql: Tx, request: Request): Promise<AuthenticatedSession | null>`
  - `logoutSession(sql: Tx, request: Request): Promise<void>`
  - `changeUserPassword(sql: Tx, params: { userId: UUID; currentPassword: string; newPassword: string; confirmPassword: string }): Promise<AuthActionResult<{ rawToken: string; expiresAt: string }>>`
- **Dependencies**: DatabaseFetch, password hashing/policy, UUID helpers, `UserRole`, `ErrorCodes`.
- **Behavior**: Login hashes a random raw session token for storage and creates a 24-hour session. Password change updates the hash and rotates/invalidate sessions transactionally.

### Password hash module
- **Source**: `src/server/service/password-hash.ts`
- **Operations**: `hashPassword`, `verifyPassword`, development-only synchronous variants.
- Sync functions call `assertNotProduction` and are intended for local seeding/tests.

### Password policy module
- **Source**: `src/server/service/password-policy.ts`
- **Constants**: minimum 8 characters and maximum 72 UTF-8 bytes.
- **Operation**: `validatePasswordPolicy(password): PasswordValidationResult`.

## 7. Household service

### `households.ts` module
- **Source**: `src/server/service/households.ts`
- **Operations**:
  - `createHouseholdForRequest(sql: Tx, request: Request, input: NewHousehold): Promise<Result>`
  - `getHouseholdsForRequest(sql: Tx, request: Request): Promise<Result<HouseholdView[]>>`
- **Authorization**: ADMIN, MANAGER, and STAFF may create households.
- **Create behavior**: validates origin/session/input, verifies apartment uniqueness, creates a household and initial resident in one transaction, and sets the resident as `headId`.
- **Read behavior**: requires a valid session, loads households and residents, sorts households/residents, and returns a view projection.

## 8. Fee service

### `fees.ts` module
- **Source**: `src/server/service/fees.ts`
- **Operations**:
  - `createFeeForRequest(sql: Tx, request: Request, input: NewFee): Promise<Result>`
  - `getFeesForRequest(sql: Tx, request: Request): Promise<Result<FeeView[]>>`
- **Authorization**: ADMIN, MANAGER, and STAFF may create fees.
- **Status behavior**:
  - PAID when paid total >= amount due.
  - OVERDUE when due date is before today and not fully paid.
  - PARTIAL when some payment exists and not overdue.
  - UNPAID otherwise.
- **Relationships**: Reads fees, households, and payments and joins them in memory.

### `fee-filters.ts` module
- **Source**: `src/lib/fee-filters.ts`
- **Operations**: `getRemainingAmount`, `getQuarterFromDate`, `getYearFromDate`, `getAvailableYears`, `filterFees`.
- **Purpose**: Pure filtering/view helpers for the fee-management page.

## 9. Donation service

### `donations.ts` module
- **Source**: `src/server/service/donations.ts`
- **Operations**:
  - `validateDonationCampaignInput(input: unknown): Result<ValidatedDonationCampaign>`
  - `createDonationForRequest(sql: Tx, request: Request, input: NewDonationCampaign): Promise<Result>`
  - `deleteDonationForRequest(sql: Tx, request: Request, input: DeleteDonationCampaignInput): Promise<Result>`
  - `getDonationsForRequest(sql: Tx, request: Request): Promise<Result<Donation[]>>`
- **Authorization**: Creating/deleting is limited to ADMIN, MANAGER, and STAFF. Listing requires any authenticated session.
- **Delete behavior**: Campaign deletion is allowed only if no contribution exists; database foreign keys remain a concurrency safeguard.

### Absence of payment/contribution service operations

An exact source search found neither `createFeePayment()` nor `createContributionForRequest()`. There is also no similarly named payment or contribution action in `src/lib/`, no payment/contribution API route under `src/routes/api/`, and no matching UI form. The implemented integration points are:

- Fee payments are represented by `FeePaymentDB`, inserted by `seedFeePayments()` in `seed-database-table.ts`, and read only indirectly by `getFeesForRequest()` when calculating `paidAmount`.
- Donation contributions are represented by `DonationRecordDB`, inserted by `seedDonationRecords()`, and read by `deleteDonationForRequest()` to block campaign deletion.
- Campaign-level donation creation, deletion, and listing are the only completed donation service integrations.

## 10. SolidStart adapters and UI components

### `lib/auth.ts`
- Exports server queries/actions and client helpers:
  `getCurrentUserQuery`, `requireUserQuery`, `invalidateAuthQueries`, `loginServer`, `logoutServer`, `changePasswordServer`, `loginRequest`, `logoutRequest`, `changePasswordRequest`.

### `lib/households.ts`
- `getHouseholdsQuery` and `createHouseholdAction`.

### `lib/fees.ts`
- `getFeesQuery` and `createFeeAction`.

### `lib/donations.ts`
- `getDonationsQuery`, `createDonationAction`, `deleteDonationAction`.

### Page/component functions
- `App`, `Nav`, `PasswordField`, `LoginPage`, `ChangePasswordPage`, `DashboardPage`, `HouseholdManagementPage`, `FeeManagementPage`, `DonationManagementPage`, and placeholder pages are Solid/TypeScript functions, not classes.
- `PasswordField` owns a local `visible` signal and emits values through `onInput`.
- Protected pages call `requireUserQuery`; login calls `getCurrentUserQuery`.
- The dashboard route contains mock apartment, fee, donation, and statistics data rather than live service results.

## 11. Relationship summary

- `Session` associates with `User` through `userId`.
- `Resident` associates with `Household` through `householdId`.
- `Household.headId` references a resident, so a household has an optional designated head.
- `Fee` associates with `Household` through `householdId`.
- `FeePayment` associates with `Fee` and `User` through `feeId` and `recordedBy`.
- `DonationRecord` associates with `Donation`, `Household`, and `User`.
- Services use dependency relationships to `DatabaseFetch`, authentication, validation, and result types.
- UI adapter modules compose/delegate to server services and do not contain database CRUD implementations.
