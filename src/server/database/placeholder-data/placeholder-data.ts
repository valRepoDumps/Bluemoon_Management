import type { UserDB, SessionDB, HouseholdDB, ResidentDB, FeeDB, DonationDB, DonationRecordDB, FeePaymentDB } from '../common/Schema';
import { generateUUID, UUID } from '~/types/UUID';
import { UserRole } from '~/types/User';
import { HouseholdStatus } from '~/types/Household';
import { hashPasswordSync, verifyPasswordSync} from '../../service/password-hash';
// use static uuid to allow insert into table later witout error
const ids = {
  users: {
    huong:   "10000000-0000-4000-8000-000000000001",
    admin:   "10000000-0000-4000-8000-000000000002",
    manager: "10000000-0000-4000-8000-000000000003",
  },
  sessions: {
    huong: "20000000-0000-4000-8000-000000000001",
  },
  households: {
    h1203: "30000000-0000-4000-8000-000000000001",
    h1204: "30000000-0000-4000-8000-000000000002",
    h1205: "30000000-0000-4000-8000-000000000003",
  },
  residents: {
    r1: "40000000-0000-4000-8000-000000000001",
    r2: "40000000-0000-4000-8000-000000000002",
    r3: "40000000-0000-4000-8000-000000000003",
  },
  fees: {
    mgmt1203Nov:    "50000000-0000-4000-8000-000000000001",
    parking1203Nov: "50000000-0000-4000-8000-000000000002",
    mgmt1204Nov:    "50000000-0000-4000-8000-000000000003",
    mgmt1203Dec:    "50000000-0000-4000-8000-000000000004",
    mgmt1204Dec:    "50000000-0000-4000-8000-000000000005",
  },
  feePayments: {
    pay1: "60000000-0000-4000-8000-000000000001",
    pay2: "60000000-0000-4000-8000-000000000002",
    pay3: "60000000-0000-4000-8000-000000000003",
  },
  donations: {
    poor:  "70000000-0000-4000-8000-000000000001",
    study: "70000000-0000-4000-8000-000000000002",
  },
  donationRecords: {
    dr1: "80000000-0000-4000-8000-000000000001",
    dr2: "80000000-0000-4000-8000-000000000002",
    dr3: "80000000-0000-4000-8000-000000000003",
  },
} satisfies Record<string, Record<string, UUID>>;

// 2. Annotate the type instead of using `as X[]`, so the compiler checks the data
export const mockUsers: UserDB[] = [
  {
    id: ids.users.huong,
    email: "nv.huong@bluemoon.com",
    passwordHash: hashPasswordSync("huong2000"),
    name: "Nguyễn Thị Hương",
    role: UserRole.STAFF,
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    deletedAt: null,
  },
  {
    id: ids.users.admin,
    email: "admin@bluemoon.com",
    passwordHash: hashPasswordSync("bluemoon-min"),
    name: "Quản Trị Viên",
    role: UserRole.ADMIN,
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    deletedAt: null,
  },
  {
    id: ids.users.manager,
    email: "manager@bluemoon.com",
    passwordHash: hashPasswordSync("bluemoon-man"),
    name: "Trần Văn Quản Lý",
    role: UserRole.MANAGER,
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    deletedAt: null,
  },
];

export const mockSessions: SessionDB[] = [
  {
    id: ids.sessions.huong,
    userId: ids.users.huong,                 // -> mockUsers[0]
    token: "token_1_1763300000",
    createdAt: "2026-11-16T08:00:00Z",
    expiresAt: "2026-11-17T08:00:00Z",
  },
];

export const mockHouseholds: HouseholdDB[] = [
  {
    id: ids.households.h1203,
    headId: ids.residents.r1,                // -> resident in this household
    number: 1203,                          // was a number, must be a string
    status: HouseholdStatus.ACTIVE,
  },
  {
    id: ids.households.h1204,
    headId: ids.residents.r3,                // -> resident in this household
    number: 1204,
    status: HouseholdStatus.ACTIVE,
  },
  {
    id: ids.households.h1205,
    headId: null,                            // vacant, so no head
    number: 1205,
    status: HouseholdStatus.VACANT,
  },
];

export const mockResidents: ResidentDB[] = [
  {
    id: ids.residents.r1,
    householdId: ids.households.h1203,
    name: "Nguyễn Văn An",
    phoneNumber: "0912345678",
    birthDate: "1980-01-15",
    relationship: "Chủ hộ",
  },
  {
    id: ids.residents.r2,
    householdId: ids.households.h1203,
    name: "Nguyễn Thị Lan",
    phoneNumber: "0987654321",
    birthDate: "1985-06-20",
    relationship: "Vợ",
  },
  {
    id: ids.residents.r3,
    householdId: ids.households.h1204,
    name: "Trần Thị Bình",
    phoneNumber: "0901122334",
    birthDate: "1975-11-10",
    relationship: "Chủ hộ",
  },
];

// Keeps seed.ts and the tests working unchanged
// Amounts are whole VND (no minor unit).
export const mockFees: FeeDB[] = [
  // 1203: November fees, both fully paid
  { id: ids.fees.mgmt1203Nov, householdId: ids.households.h1203, feeName: "Phí quản lý tháng 11/2026", amountDue: 850000, dueDate: "2026-11-30" },
  { id: ids.fees.parking1203Nov, householdId: ids.households.h1203, feeName: "Phí gửi xe tháng 11/2026", amountDue: 120000, dueDate: "2026-11-30" },
  // 1204: November fee, partially paid (350,000 still overdue)
  { id: ids.fees.mgmt1204Nov, householdId: ids.households.h1204, feeName: "Phí quản lý tháng 11/2026", amountDue: 850000, dueDate: "2026-11-30" },
  // December fees, unpaid and not yet due
  { id: ids.fees.mgmt1203Dec, householdId: ids.households.h1203, feeName: "Phí quản lý tháng 12/2026", amountDue: 850000, dueDate: "2026-12-31" },
  { id: ids.fees.mgmt1204Dec, householdId: ids.households.h1204, feeName: "Phí quản lý tháng 12/2026", amountDue: 850000, dueDate: "2026-12-31" },
];

export const mockFeePayments: FeePaymentDB[] = [
  { id: ids.feePayments.pay1, feeId: ids.fees.mgmt1203Nov, amount: 650000, paymentDate: "2026-11-20T03:15:00Z", recordedBy: ids.users.huong },
  { id: ids.feePayments.pay2, feeId: ids.fees.mgmt1203Dec, amount: 20000, paymentDate: "2026-11-20T03:16:00Z", recordedBy: ids.users.huong },
  { id: ids.feePayments.pay3, feeId: ids.fees.mgmt1204Nov, amount: 500000, paymentDate: "2026-11-28T08:40:00Z", recordedBy: ids.users.huong },
];

export const mockDonations: DonationDB[] = [
  { id: ids.donations.poor, name: "Quỹ vì người nghèo 2026", startDate: "2026-10-01", endDate: "2026-12-31" },
  { id: ids.donations.study, name: "Quỹ khuyến học", startDate: "2026-09-01", endDate: null }, // open-ended
];

export const mockDonationRecords: DonationRecordDB[] = [
  { id: ids.donationRecords.dr1, donationId: ids.donations.poor, householdId: ids.households.h1203, amount: 200000, contributionDate: "2026-10-15T01:30:00Z", recordedBy: ids.users.huong },
  { id: ids.donationRecords.dr2, donationId: ids.donations.poor, householdId: ids.households.h1204, amount: 100000, contributionDate: "2026-10-18T02:10:00Z", recordedBy: ids.users.huong },
  { id: ids.donationRecords.dr3, donationId: ids.donations.study, householdId: ids.households.h1203, amount: 500000, contributionDate: "2026-11-18T04:00:00Z", recordedBy: ids.users.manager },
];

export const mockDatabase = {
  users: mockUsers,
  sessions: mockSessions,
  households: mockHouseholds,
  residents: mockResidents,
  fees: mockFees,
  feePayments: mockFeePayments,
  donations: mockDonations,
  donationRecords: mockDonationRecords,
};