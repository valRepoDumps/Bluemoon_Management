# Bluemoon Management System - UML Class Diagram

This document reconstructs the design from the current TypeScript source. In Mermaid, <<service>>, <<component>>, and <<module>> are documentation stereotypes; the source implements these mainly as exported functions, not as runtime classes.

## 1. Overall system diagram

```mermaid
classDiagram
  direction LR

  %% DomainTypes
    class UserRole {
      <<enumeration>>
      ADMIN
      STAFF
      MANAGER
    }
    class HouseholdStatus {
      <<enumeration>>
      ACTIVE
      VACANT
    }
    class FeeStatus {
      <<enumeration>>
      PAID
      PARTIAL
      OVERDUE
      UNPAID
    }
    class UUID {
      <<type-alias>>
      string
    }
    class User {
      <<interface>>
      +id UUID
      +email string
      +passwordHash string
      +name string
      +role UserRole
      +createdAt string
      +updatedAt string
      +deletedAt string_or_null
    }
    class Session {
      <<interface>>
      +id SessionID
      +userId UserID
      +token string
      +createdAt string
      +expiresAt string
    }
    class Household {
      <<interface>>
      +household_id HouseHoldID
      +headId ResidentID_or_null
      +number string
      +status HouseholdStatus
    }
    class Resident {
      <<interface>>
      +resident_id ResidentID
      +householdId HouseHoldID
      +phoneNumber string_or_null
      +birthDate string
      +relationship string
    }
    class Donation {
      <<interface>>
      +donation_id DonationID
      +name string
      +start_date string
      +end_date string_or_optional
    }
    class Fee {
      <<interface>>
      +fee_id FeeID
      +household_id HouseHoldID
      +fee_name string
      +amount_due number
      +due_date string
    }
    class FeePayment {
      <<interface>>
      +id PaymentID
      +feeId FeeID
      +amount number
      +paymentDate string
      +recordedBy number
    }
    class DonationRecord {
      <<interface>>
      +id DonationRecordID
      +DonationId DonationID
      +householdId HouseHoldID
      +amount number
      +contributionDate string
      +recordedBy number
    }
  %% DatabaseLayer
    class Schema {
      <<module>>
      +users
      +sessions
      +households
      +residents
      +fees
      +payments
      +donations
      +contributions
      +snake(s) string
    }
    class Col~T~ {
      <<interface>>
      +sql string
      +_type T
    }
    class DatabaseFetch {
      <<module>>
      +getDb() postgres.Sql
      +getMany(sql, name, where) Promise
      +getOne(sql, name, where) Promise
      +insertMany(sql, name, objects, options) Promise
      +insertOne(sql, name, object, options) Promise
      +updateMany(sql, name, where, patch) Promise~number~
      +updateById(sql, name, id, patch) Promise~boolean~
      +deleteMany(sql, name, where) Promise~number~
      +deleteById(sql, name, id) Promise~boolean~
      +withTransaction(sql, fn) Promise
      +createTable(sql, name) Promise
      +createTables() Promise
    }
    class SeedTable {
      <<module>>
      +seedUsers(sql, users) Promise
      +seedSessions(sql, sessions) Promise
      +seedHouseholds(sql, households) Promise
      +seedResidents(sql, residents) Promise
      +seedFees(sql, fees) Promise
      +seedFeePayments(sql, payments) Promise
      +seedDonations(sql, donations) Promise
      +seedDonationRecords(sql, records) Promise
    }
  %% Services
    class AuthService {
      <<module>>
      +loginUser(sql, email, password) AuthActionResult
      +getSessionUser(sql, request) AuthenticatedSession_or_null
      +logoutSession(sql, request) Promise~void~
      +changeUserPassword(sql, params) AuthActionResult
      +hashSessionToken(rawToken) string
      +generateSessionToken() string
      +parseSessionTokenFromRequest(request) string_or_null
      +isSameOriginRequest(request) boolean
    }
    class HouseholdService {
      <<module>>
      +createHouseholdForRequest(sql, request, input) Promise~Result~
      +getHouseholdsForRequest(sql, request) Promise~Result~
    }
    class FeeService {
      <<module>>
      +createFeeForRequest(sql, request, input) Promise~Result~
      +getFeesForRequest(sql, request) Promise~Result~
    }
    class DonationService {
      <<module>>
      +createDonationForRequest(sql, request, input) Promise~Result~
      +deleteDonationForRequest(sql, request, input) Promise~Result~
      +getDonationsForRequest(sql, request) Promise~Result~
      +validateDonationCampaignInput(input) Result
    }
  %% APIAndUI
    class ApiResponse~T~ {
      <<class>>
      +code ErrorCode
      +data T
      +constructor(code, data)
      +toJSON() object
    }
    class AuthLib {
      <<module>>
      +getCurrentUserQuery() SafeUser_or_null
      +requireUserQuery() SafeUser
      +invalidateAuthQueries() Promise~void~
      +loginServer(email, password) ServerAuthResult
      +logoutServer() boolean
      +changePasswordServer(payload) ServerAuthResult
    }
    class HouseholdLib {
      <<module>>
      +getHouseholdsQuery() Result
      +createHouseholdAction(input) Result
    }
    class FeeLib {
      <<module>>
      +getFeesQuery() Result
      +createFeeAction(input) Result
    }
    class DonationLib {
      <<module>>
      +getDonationsQuery() Result
      +createDonationAction(input) Result
      +deleteDonationAction(input) Result
    }
    class FeeFilters {
      <<module>>
      +getRemainingAmount(fee) number
      +getQuarterFromDate(dueDate) Quarter_or_null
      +getYearFromDate(dueDate) string_or_null
      +getAvailableYears(fees) string[]
      +filterFees(fees, options) FeeView[]
    }
    class PasswordHash {
      <<module>>
      +hashPassword(password) Promise~string~
      +verifyPassword(password, hash) Promise~boolean~
    }
    class PasswordPolicy {
      <<module>>
      +validatePasswordPolicy(password) PasswordValidationResult
    }
    class ErrorCodes {
      <<const-object>>
      SUCCESS
      VALIDATION_ERROR
      INVALID_CREDENTIALS
      UNAUTHENTICATED
      FORBIDDEN
      NOT_FOUND
      DUPLICATE_OR_CONFLICT
      BUSINESS_RULE_VIOLATION
      SYSTEM_OR_DATABASE_ERROR
    }
    class Result~T,E~ {
      <<union-type>>
      ok_true_data_T
      ok_false_error_E
    }
  Schema ..> Col : contains
  DatabaseFetch ..> Schema : reads table and column metadata
  SeedTable ..> DatabaseFetch : inserts and creates tables
  AuthService ..> DatabaseFetch : get and write users/sessions
  HouseholdService ..> DatabaseFetch : get and write households/residents
  FeeService ..> DatabaseFetch : get/write fees and read payments
  DonationService ..> DatabaseFetch : get/write/delete campaigns and read contributions
  AuthService ..> ApiResponse : uses ErrorCodes
  ApiResponse ..> ErrorCodes : code
  HouseholdService ..> Result : returns
  FeeService ..> Result : returns
  DonationService ..> Result : returns
  AuthLib ..> AuthService : invokes
  HouseholdLib ..> HouseholdService : invokes
  FeeLib ..> FeeService : invokes
  DonationLib ..> DonationService : invokes
  FeeFilters ..> FeeView : filters
  AuthService ..> PasswordHash : hashes/verifies
  AuthService ..> PasswordPolicy : validates

  User "1" --> "0..*" Session : userId
  Household "1" --> "0..*" Resident : householdId
  Household "1" --> "0..1" Resident : headId
  Household "1" --> "0..*" Fee : household
  Fee "1" --> "0..*" FeePayment : fee
  Donation "1" --> "0..*" DonationRecord : campaign
  Household "1" --> "0..*" DonationRecord : contributor
  User "1" --> "0..*" FeePayment : recordedBy
  User "1" --> "0..*" DonationRecord : recordedBy
  Resident ..> Household : householdId
  User ..> UserRole : role
  Household ..> HouseholdStatus : status
  Fee ..> FeeStatus : computed status
```

## 2. Authentication module

```mermaid
classDiagram
  class SafeUser {
    <<interface>>
    +id UUID
    +email string
    +name string
    +role UserRole
  }
  class AuthenticatedSession {
    <<interface>>
    +sessionId UUID
    +user SafeUser
  }
  class AuthActionResult~T~ {
    <<union-type>>
  }
  class AuthService {
    <<module>>
    +loginUser(sql, email, password) AuthActionResult
    +getSessionUser(sql, request) AuthenticatedSession_or_null
    +logoutSession(sql, request) Promise~void~
    +changeUserPassword(sql, params) AuthActionResult
  }
  class PasswordPolicy {
    <<module>>
    +PASSWORD_MIN_LENGTH 8
    +PASSWORD_MAX_BYTES 72
    +validatePasswordPolicy(password) PasswordValidationResult
  }
  class PasswordValidationResult {
    <<interface>>
    +valid boolean
    +error string_optional
  }
  class PasswordHash {
    <<module>>
    +hashPassword(password) Promise~string~
    +verifyPassword(password, hash) Promise~boolean~
  }
  class AuthLib {
    <<module>>
    +getCurrentUserQuery() SafeUser_or_null
    +requireUserQuery() SafeUser
    +loginServer(email, password) ServerAuthResult
    +logoutServer() boolean
    +changePasswordServer(payload) ServerAuthResult
  }
  AuthenticatedSession *-- SafeUser
  AuthService ..> SafeUser : returns
  AuthService ..> AuthenticatedSession : returns
  AuthService ..> PasswordPolicy : validates
  AuthService ..> PasswordHash : hashes/verifies
  AuthLib ..> AuthService : invokes
  PasswordPolicy ..> PasswordValidationResult : returns
```

## 3. Household and fee modules

```mermaid
classDiagram
  class HouseholdDB {
    <<derived-row-interface>>
    +id UUID
    +headId UUID_or_null
    +number number
    +status HouseholdStatus
  }
  class ResidentDB {
    <<derived-row-interface>>
    +id UUID
    +householdId UUID
    +name string
    +phoneNumber string_or_null
    +birthDate string
    +relationship string
  }
  class HouseholdView {
    <<interface>>
    +id string
    +number string
    +status string
    +head ResidentView_or_null
    +residents ResidentView[]
  }
  class ResidentView {
    <<interface>>
    +id string
    +name string
    +phoneNumber string_or_null
    +birthDate string
    +relationship string
  }
  class NewHousehold {
    <<interface>>
    +number string
    +headName string
    +headPhone string
    +headBirthDate string
  }
  class FeeDB {
    <<derived-row-interface>>
    +id UUID
    +householdId UUID
    +feeName string
    +amountDue number
    +dueDate string
  }
  class FeePaymentDB {
    <<derived-row-interface>>
    +id UUID
    +feeId UUID
    +amount number
    +paymentDate string
    +recordedBy UUID
  }
  class FeeView {
    <<interface>>
    +id FeeID
    +householdId HouseHoldID
    +householdNumber string
    +feeName string
    +amountDue number
    +paidAmount number
    +dueDate string
    +status FeeStatus
  }
  class NewFee {
    <<interface>>
    +householdId HouseHoldID
    +feeName string
    +amountDue string_or_number
    +dueDate string
  }
  HouseholdView *-- "0..*" ResidentView : residents
  HouseholdView o-- "0..1" ResidentView : head
  HouseholdDB "1" --> "0..*" ResidentDB : householdId
  FeeDB "1" --> "0..*" FeePaymentDB : feeId
  HouseholdDB "1" --> "0..*" FeeDB : householdId
  HouseholdService ..> NewHousehold : accepts
  HouseholdService ..> HouseholdView : produces
  FeeService ..> NewFee : accepts
  FeeService ..> FeeView : produces
```

## 4. Donation and database module

```mermaid
classDiagram
  class DonationDB {
    <<derived-row-interface>>
    +id UUID
    +name string
    +startDate string
    +endDate string_or_null
  }
  class DonationRecordDB {
    <<derived-row-interface>>
    +id UUID
    +donationId UUID
    +householdId UUID
    +amount number
    +contributionDate string
    +recordedBy UUID
  }
  class NewDonationCampaign {
    <<interface>>
    +name string
    +startDate string
    +endDate string_optional
  }
  class DeleteDonationCampaignInput {
    <<interface>>
    +donationId DonationID
  }
  class ValidatedDonationCampaign {
    <<derived-type>>
    +name string
    +startDate string
    +endDate string_or_null
  }
  class DonationService {
    <<module>>
    +createDonationForRequest(sql, request, input) Promise~Result~
    +deleteDonationForRequest(sql, request, input) Promise~Result~
    +getDonationsForRequest(sql, request) Promise~Result~
  }
  class DatabaseFetch {
    <<module>>
    +getMany
    +getOne
    +insertMany
    +insertOne
    +updateMany
    +updateById
    +deleteMany
    +deleteById
    +withTransaction
  }
  DonationDB "1" --> "0..*" DonationRecordDB : donationId
  DonationService ..> NewDonationCampaign : accepts
  DonationService ..> DeleteDonationCampaignInput : accepts
  DonationService ..> ValidatedDonationCampaign : validates
  DonationService ..> DonationDB : reads/writes
  DonationService ..> DatabaseFetch : dependency
```

## Relationship explanation

- **User -- Session**: One user can have many sessions through `sessions.user_id`. This is an association; the model does not create a class object hierarchy.
- **Household -- Resident**: `residents.household_id` points to a household. The household is the aggregate/owner of resident records in application operations, while `headId` also points to one resident for the head.
- **Household -- Fee**: Each fee row references one household by `household_id`; a household may have many fees.
- **Fee -- FeePayment**: Each payment references a fee by `fee_id`; payment rows aggregate the paid amount for the displayed fee status.
- **Donation -- DonationRecord**: Each contribution references a campaign by `donation_id`.
- **Household -- DonationRecord**: Each contribution references a household.
- **User -- Payment/Contribution**: `recorded_by` association identifies the user that recorded the row.
- **DatabaseFetch --> Schema**: Generic database operations depend on schema metadata and derived row types.
- **Services --> DatabaseFetch**: Services perform persistence through the generic CRUD and transaction helpers.
- **UI/action modules --> services**: SolidStart query/action modules obtain `Request` events and delegate to server services.
- **No UML inheritance**: The source defines no inheritance. `ApiResponse<T>` is a real generic class. All shared behavior is composition or standalone functions.
