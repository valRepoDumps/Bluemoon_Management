import { query, revalidate } from "@solidjs/router";
import { getRequestEvent } from "solid-js/web";
import { ApiResponse } from "~/server/api/ApiResponse";
import { ErrorCodes, type ErrorCode } from "~/server/api/ErrorCode";
import {
  changeAccountRole,
  deleteAccount,
  listAccounts,
  registerAccount,
  type AccountSummary,
} from "~/server/service/account";

import { getSessionUser, isSameOriginRequest } from "~/server/service/auth";
import type { UserRole } from "~/types/User";
import type { UUID } from "~/types/UUID";
import { getDb } from "../server/database/common/DatabaseFetch";

export const ACCOUNTS_CACHE_KEY = "accounts";

// Server functions must return plain objects, because the serializer rejects class
// instances. That is why every ApiResponse goes through toJSON() before it is returned.
const failure = <T extends { message?: string }>(code: ErrorCode, message: string) =>
  new ApiResponse(code, { message } as T).toJSON();

/** Shared request checks. The admin permission itself is checked in the service. */
async function runAsUser<T extends { message?: string }>(
  run: (sql: ReturnType<typeof getDb>, actorId: UUID) => Promise<ApiResponse<T>>,
) {
  const event = getRequestEvent();
  if (!event) {
    return failure<T>(ErrorCodes.SYSTEM_OR_DATABASE_ERROR, "Không thể xử lý yêu cầu.");
  }
  if (!isSameOriginRequest(event.request)) {
    return failure<T>(ErrorCodes.FORBIDDEN, "Yêu cầu không hợp lệ.");
  }

  event.response.headers.set("Cache-Control", "no-store");
  try {
    const sql = getDb();
    const session = await getSessionUser(sql, event.request);
    if (!session) {
      return failure<T>(ErrorCodes.UNAUTHENTICATED, "Vui lòng đăng nhập.");
    }

    return (await run(sql, session.user.id)).toJSON();
  } catch (error) {
    console.error("Account server error:", error instanceof Error ? error.message : "Unknown error");
    return failure<T>(ErrorCodes.SYSTEM_OR_DATABASE_ERROR, "Lỗi hệ thống. Vui lòng thử lại sau.");
  }
}

export const getAccountsQuery = query(
  async () => {
    "use server";
    return runAsUser<{ accounts?: AccountSummary[]; message?: string }>((sql, actorId) =>
      listAccounts(sql, actorId),
    );
  },
  ACCOUNTS_CACHE_KEY,
);

export async function registerAccountServer(input: {
  email: string;
  role: UserRole;
  name?: string;
}) {
  "use server";
  return runAsUser((sql, actorId) =>
    registerAccount(sql, actorId, {
      email: typeof input?.email === "string" ? input.email : "",
      name: typeof input?.name === "string" ? input.name : undefined,
      role: input?.role,
    }),
  );
}

export async function changeAccountRoleServer(
  userId: UUID,
  role: UserRole,
) {
  "use server";
  return runAsUser((sql, actorId) => changeAccountRole(sql, actorId, userId, role));
}

export async function deleteAccountServer(userId: UUID) {
  "use server";
  return runAsUser((sql, actorId) => deleteAccount(sql, actorId, userId));
}

/* ---- Client helpers: call the server, then refresh the account list. ---- */

export async function registerAccountRequest(input: {
  email: string;
  role: UserRole;
  name?: string;
}) {
  const result = await registerAccountServer(input);
  if (result.code === ErrorCodes.SUCCESS) await revalidate(ACCOUNTS_CACHE_KEY);
  return result;
}

export async function changeAccountRoleRequest(userId: UUID, role: UserRole) {
  const result = await changeAccountRoleServer(userId, role);
  if (result.code === ErrorCodes.SUCCESS) await revalidate(ACCOUNTS_CACHE_KEY);
  return result;
}

export async function deleteAccountRequest(userId: UUID) {
  const result = await deleteAccountServer(userId);
  if (result.code === ErrorCodes.SUCCESS) await revalidate(ACCOUNTS_CACHE_KEY);
  return result;
}