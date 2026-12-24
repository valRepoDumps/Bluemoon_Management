import crypto from "node:crypto";
import { ApiResponse } from "~/server/api/ApiResponse";
import { ErrorCodes, type ErrorCode } from "~/server/api/ErrorCode";
import type { SafeUser } from "~/server/service/auth";
import { hashPassword } from "~/server/service/password-hash";
import { validatePasswordPolicy } from "~/server/service/password-policy";
import { UserRole } from "~/types/User";
import { generateUUID, isUUID, type UUID } from "~/types/UUID";
import { isValidEmail } from "~/utils/stringValidation";
import { getTodayISOString } from "~/utils/time";
import {
  deleteMany,
  getMany,
  getOne,
  insertOne,
  updateById,
  withTransaction,
  type Tx,
} from "../database/common/DatabaseFetch";
import { Tables, type UserDB } from "../database/common/Schema";

export interface AccountSummary extends SafeUser {
  createdAt: string;
}

const fail = (code: ErrorCode, message: string) =>
  new ApiResponse<{ message?: string }>(code, { message });

const forbidden = () =>
  fail(ErrorCodes.FORBIDDEN, "Bạn không có quyền quản lý tài khoản.");

const notFound = () =>
  fail(ErrorCodes.NOT_FOUND, "Không tìm thấy tài khoản.");

const isRole = (value: unknown): value is UserRole =>
  Object.values(UserRole).includes(value as UserRole);

const toSummary = (u: UserDB): AccountSummary => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  createdAt: u.createdAt,
});

/** Re-reads the actor from the database and locks the row until the transaction ends. */
async function isActiveAdmin(tx: Tx, actorId: UUID): Promise<boolean> {
  const actor = await getOne(tx, Tables.users, { id: actorId, deletedAt: null }, { forUpdate: true });
  return actor?.role === UserRole.ADMIN;
}

function generatePassword(length = 16): string {
  // Look-alike characters (0/O, 1/l/I) are left out, since the password is copied by hand.
  const groups = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnpqrstuvwxyz", "23456789", "!@#$%*?"];
  const pick = (chars: string) => chars[crypto.randomInt(chars.length)];

  const result = groups.map(pick); // at least one of each kind
  while (result.length < length) result.push(pick(groups.join("")));

  for (let i = result.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result.join("");
}

export async function listAccounts(
  sql: Tx,
  actorId: UUID,
): Promise<ApiResponse<{ accounts?: AccountSummary[]; message?: string }>> {
  const actor = await getOne(sql, Tables.users, { id: actorId, deletedAt: null });
  if (actor?.role !== UserRole.ADMIN) return forbidden();

  const users = await getMany(sql, Tables.users, { deletedAt: null });
  const accounts = users.map(toSummary).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return new ApiResponse(ErrorCodes.SUCCESS, { accounts });
}

/** Creates an account, or restores a deleted one with the same email. */
export async function registerAccount(
  sql: Tx,
  actorId: UUID,
  input: { email: string; role: UserRole; name?: string },
): Promise<ApiResponse<{ account?: AccountSummary; temporaryPassword?: string; message?: string }>> {
  const email = input.email.trim().toLowerCase();
  const name = input.name?.trim() || email.split("@")[0];

  if (!isValidEmail(email) || email.length > 255 || name.length > 255) {
    return fail(ErrorCodes.VALIDATION_ERROR, "Email hoặc tên không hợp lệ.");
  }
  if (!isRole(input.role)) {
    return fail(ErrorCodes.VALIDATION_ERROR, "Vai trò không hợp lệ.");
  }

  const temporaryPassword = generatePassword();
  const policy = validatePasswordPolicy(temporaryPassword);
  if (!policy.valid) {
    throw new Error(`Generated password fails the password policy: ${policy.error}`);
  }
  const passwordHash = await hashPassword(temporaryPassword);

  const taken = () =>
    fail(ErrorCodes.DUPLICATE_OR_CONFLICT, "Email này đã có tài khoản.");

  try {
    return await withTransaction(sql, async (tx): Promise<ApiResponse<{ account?: AccountSummary; temporaryPassword?: string; message?: string }>> => {
      if (!(await isActiveAdmin(tx, actorId))) return forbidden();

      const existing = await getOne(tx, Tables.users, { email }, { forUpdate: true });
      if (existing && !existing.deletedAt) return taken();

      const now = getTodayISOString();
      const user: UserDB = {
        id: existing?.id ?? generateUUID(),
        email,
        passwordHash,
        name,
        role: input.role,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        deletedAt: null,
      };

      if (existing) {
        const { id, ...changes } = user;
        await updateById(tx, Tables.users, id, changes);
        await deleteMany(tx, Tables.sessions, { userId: id });
      } else {
        await insertOne(tx, Tables.users, user);
      }

      return new ApiResponse(ErrorCodes.SUCCESS, { account: toSummary(user), temporaryPassword });
    });
  } catch (error) {
    // Two requests for the same new email: the UNIQUE constraint rejects the second.
    if ((error as { code?: string }).code === "23505") return taken();
    throw error;
  }
}

export async function changeAccountRole(
  sql: Tx,
  actorId: UUID,
  targetId: UUID,
  role: UserRole,
): Promise<ApiResponse<{ message?: string }>> {
  if (!isUUID(targetId) || !isRole(role)) {
    return fail(ErrorCodes.VALIDATION_ERROR, "Dữ liệu không hợp lệ.");
  }
  if (targetId === actorId) {
    return fail(ErrorCodes.BUSINESS_RULE_VIOLATION, "Không thể tự đổi vai trò của mình.");
  }

  return withTransaction(sql, async (tx): Promise<ApiResponse<{ message?: string }>> => {
    if (!(await isActiveAdmin(tx, actorId))) return forbidden();

    const target = await getOne(tx, Tables.users, { id: targetId, deletedAt: null });
    if (!target) return notFound();

    await updateById(tx, Tables.users, targetId, { role, updatedAt: getTodayISOString() });
    return new ApiResponse(ErrorCodes.SUCCESS, {});
  });
}

/** Soft delete: the row stays because payments and contributions reference it. */
export async function deleteAccount(
  sql: Tx,
  actorId: UUID,
  targetId: UUID,
): Promise<ApiResponse<{ message?: string }>> {
  if (!isUUID(targetId)) {
    return fail(ErrorCodes.VALIDATION_ERROR, "Dữ liệu không hợp lệ.");
  }
  if (targetId === actorId) {
    return fail(ErrorCodes.BUSINESS_RULE_VIOLATION, "Không thể tự xóa tài khoản của mình.");
  }

  return withTransaction(sql, async (tx): Promise<ApiResponse<{ message?: string }>> => {
    if (!(await isActiveAdmin(tx, actorId))) return forbidden();

    const target = await getOne(tx, Tables.users, { id: targetId, deletedAt: null });
    if (!target) return notFound();

    const now = getTodayISOString();
    await updateById(tx, Tables.users, targetId, { deletedAt: now, updatedAt: now });
    await deleteMany(tx, Tables.sessions, { userId: targetId });
    return new ApiResponse(ErrorCodes.SUCCESS, {});
  });
}