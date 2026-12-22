# Bluemoon Management System - Reverse Engineering Analysis

## 1. Reconstruction method

The design was reconstructed by reading the project structure and source under `src/`, including:

- `src/types/` for domain interfaces and enums.
- `src/server/database/common/` for authoritative table definitions and generic persistence operations.
- `src/server/service/` for authentication, household, fee, donation, password, and validation behavior.
- `src/lib/` for SolidStart queries/actions and client adapters.
- `src/routes/` for page-level data access and UI behavior.
- `src/components/` for reusable UI functions.
- `src/server/database/placeholder-data/` for seed records and foreign-key usage.
- `src/utils/result.ts` and `src/server/api/` for shared result and response structures.

The result separates source types into runtime classes, interfaces, enums, type aliases, modules, and standalone functions. Runtime entities were not added where the source only uses local objects or query results.

## 2. Important dependencies

- **Server service to database**: All services call `getDb` or accept `Tx`, then use `getMany`, `getOne`, `insertOne`, `updateMany`, and `deleteById`.
- **Auth to password modules**: `auth.ts` depends on bcrypt wrappers and password policy validation.
- **UI adapters to server services**: `src/lib/*.ts` obtains a `RequestEvent`, delegates to server functions, and exposes SolidStart query/action wrappers.
- **Schema to database fetch**: `DatabaseFetch` uses `Schema`, `snake`, `TableName`, and `Row<K>` for type-safe dynamic table access.
- **Seed route to seed modules**: `/api/seed` creates the data in a transaction and uses `ApiResponse` for JSON output.
- **Fee UI to fee filters**: Fee filtering is a pure client/module concern based on `dueDate`, paid amount, and computed status.

## 3. Database relationships and multiplicities

### Direct foreign keys

- `sessions.user_id -> users.id`
- `residents.household_id -> households.id`
- `fees.household_id -> households.id`
- `payments.fee_id -> fees.id`
- `payments.recorded_by -> users.id`
- `contributions.donation_id -> donations.id`
- `contributions.household_id -> households.id`
- `contributions.recorded_by -> users.id`

These imply associations or aggregations in the UML where application behavior treats the related rows as a collection. They do not imply class inheritance or guaranteed object composition.

### Application-side household head

`households.head_id` exists in `Schema`, but is not declared with a SQL `REFERENCES` constraint. Application code:

- creates `headId` at the same time as the head `Resident`,
- uses it to set the household view's `head`,
- does not enforce it through a database foreign key.

This is a one-resident association represented as optional `headId`, not a relationship guaranteed by PostgreSQL.

## 4. Domain versus database shape differences

### Household
- `Household.number` is `string` in `src/types/Household.ts`.
- `HouseholdDB.number` is `number`, and the database column is `INTEGER`.
- Household UI view deliberately exposes `number: string` for display.

### Resident
- `Resident` has no `name` attribute in `src/types/Household.ts`.
- `ResidentDB` and `ResidentView` include `name: string`.
- `src/server/database/common/Schema.ts` also defines `name` as `VARCHAR(255) NOT NULL`.

### Donation
- `Donation` in `src/types/Payments.ts` uses `donation_id`, `start_date`, and optional `end_date`.
- `DonationDB` uses `id`, `startDate`, and nullable `endDate`.
- Service `getDonationsForRequest` maps database fields to the public `Donation` shape.

### Fee
- `Fee` in `src/types/Payments.ts` uses snake-case names.
- `FeeDB` uses camel-case source fields and the generic database helper maps these to snake-case SQL columns.
- `FeeView` is a separate display projection containing total paid amount and computed status.

### Payment and contribution
- `FeePayment.recordedBy` and `DonationRecord.recordedBy` are declared as `number` in `src/types/Payments.ts`.
- Database rows declare `recordedBy: UUID`.
- The database foreign key is `UUID REFERENCES users(id)`.
- No `createFeePayment()` or `createContributionForRequest()` implementation exists. Neither is exposed through `src/lib/` or `src/routes/api/`. Their database records can currently enter the system only through seeding or direct generic database operations.

### Donation record key spelling
- `DonationRecord.DonationId` is capitalized differently from database `DonationRecordDB.donationId`.
- No source service currently implements a contribution creation function or payment creation function; both exist mainly as seed data and interfaces.

## 5. Missing or unclear relationships

- **Resident name**: The public `Resident` interface omits a name despite it being mandatory in the DB and seed data. The system's actual view type includes it.
- **Payment creation**: `payments` exists in schema and seed data, but no create/list payment service is implemented. Fee listing calculates totals from all payment rows.
- **Contribution creation/listing**: `contributions` exists in schema and seed data, and campaign deletion checks for an existing contribution. There is no dedicated contribution CRUD service or UI.
- **Donation campaign deletion**: UI exposes deletion, while the service checks for existing contributions before deleting.
- **Registration**: `src/routes/register.tsx` is only a placeholder `<h1>Register page</h1>` and no registration service is implemented.
- **Dashboard**: `src/routes/dashboard/index.tsx` uses hard-coded mock arrays for apartment, outstanding fee, and open donation sections. It is not currently backed by the service-level household/fee/donation queries.
- **Database head foreign key**: `head_id` is not an SQL foreign key in `Schema`, so referential integrity depends on application logic.
- **Household vacancy**: No dedicated resident removal or vacancy transition service exists. Household status is used as an enum, and creation always creates `ACTIVE`.
- **Dashboard permissions**: Dashboard `checkPermission` allows the three known roles to expand details. It is separate from server service authorization and is not based on database data.

## 6. Composition and aggregation decisions

- **Composition was not inferred merely from foreign keys.**
- The new-household transaction creates a household and its initial resident together, so `HouseholdView *-- ResidentView` is reasonable for the UI projection.
- Fee and payment are modeled as association/aggregation because payments can be listed and summed for fees, but no class owns the payment lifecycle in the source.
- Donation and contribution likewise are an association in the database and service; no composite runtime object is instantiated.
- `AuthenticatedSession *-- SafeUser` is composition in the diagram because `SafeUser` is an output projection contained in the session result, not a separately persisted object.

## 7. Implemented architectural observations

- There is no conventional controller class layer. Server behavior is exposed through service functions and SolidStart server actions/queries.
- The generic database helper is the central persistence abstraction.
- Error handling uses both `Result` and auth-specific `AuthActionResult`.
- Authorization is enforced in server services rather than declared by decorators or role classes.
- Bcrypt hashing and password policy are separate modules.
- Session tokens are random 32-byte values, while only the SHA-256 digest is stored in PostgreSQL.
- Password-change operations invalidate existing sessions and insert a new session transactionally.

## 8. Evidence limitations

- The UML does not document classes that exist only in tests or mock data unless they are meaningful application types.
- React/Solid route and component functions are not represented as UML classes because they are standalone function components.
- Multiplicity values for some collections are inferred from foreign-key cardinality and explicit application loops, not from PostgreSQL constraints when a constraint is absent.
- The seed route and mock data should be manually distinguished from production behavior; mock dashboard data and seed-only accounts are not runtime business entities.
