import { A, createAsync, useNavigate } from "@solidjs/router";
import { createEffect, createSignal, For, Show } from "solid-js";
import { deleteAccountRequest, getAccountsQuery } from "~/lib/accounts";
import { ErrorCodes } from "~/server/api/ErrorCode";
import type { UUID } from "~/types/UUID";
import { UserRole } from "~/types/User";

const roleLabel = (role: UserRole) => (role === UserRole.ADMIN ? "Quản trị viên" : role);

export default function AccountsPage() {
  const navigate = useNavigate();
  const list = createAsync(() => getAccountsQuery());

  const [confirmingId, setConfirmingId] = createSignal<UUID | null>(null);
  const [deletingId, setDeletingId] = createSignal<UUID | null>(null);
  const [errorMessage, setErrorMessage] = createSignal<string | null>(null);
  const [successMessage, setSuccessMessage] = createSignal<string | null>(null);

  createEffect(() => {
    if (list()?.code === ErrorCodes.UNAUTHENTICATED) {
      navigate("/login", { replace: true });
    }
  });

  const askToDelete = (id: UUID) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setConfirmingId(() => id);
  };

  const handleDelete = async (id: UUID, email: string) => {
    if (deletingId()) return;
    setDeletingId(() => id);

    try {
      const result = await deleteAccountRequest(id);
      if (result.code !== ErrorCodes.SUCCESS) {
        setErrorMessage(result.data.message ?? "Không thể xóa tài khoản.");
        return;
      }
      setSuccessMessage(`Đã xóa tài khoản ${email}.`);
    } catch {
      setErrorMessage("Không thể kết nối đến máy chủ. Vui lòng thử lại.");
    } finally {
      setDeletingId(null);
      setConfirmingId(null);
    }
  };

  return (
    <main class="min-h-[calc(100vh-3.5rem)] bg-gray-50 px-4 py-12">
      <div class="mx-auto w-full max-w-3xl bg-white rounded-lg shadow-sm border border-gray-100 p-6 sm:p-8">
        <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 class="text-2xl font-bold text-gray-800">Quản lý tài khoản</h1>
          <Show when={list()?.code === ErrorCodes.SUCCESS}>
            <A
              href="/register"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Tạo tài khoản
            </A>
          </Show>
        </div>

        <Show when={errorMessage()}>
          <div role="alert" class="mb-5 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {errorMessage()}
          </div>
        </Show>
        <Show when={successMessage()}>
          <div role="status" class="mb-5 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800">
            {successMessage()}
          </div>
        </Show>

        <Show when={list()} fallback={<p class="text-sm text-gray-500">Đang tải...</p>}>
          {(result) => (
            <Show
              when={result().code === ErrorCodes.SUCCESS}
              fallback={<p class="text-sm text-gray-600">{result().data.message}</p>}
            >
              <ul class="divide-y divide-gray-100">
                <For each={result().data.accounts ?? []}>
                  {(account) => (
                    <li class="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div class="min-w-0">
                        <p class="font-medium text-slate-800">{account.name}</p>
                        <p class="break-all text-sm text-slate-500">{account.email}</p>
                        <p class="text-xs text-slate-400">
                          {roleLabel(account.role)} · Tạo ngày {account.createdAt.slice(0, 10)}
                        </p>
                      </div>

                      <Show
                        when={confirmingId() === account.id}
                        fallback={
                          <button
                            type="button"
                            aria-label={`Xóa ${account.email}`}
                            disabled={deletingId() !== null}
                            class="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                            onClick={() => askToDelete(account.id)}
                          >
                            Xóa
                          </button>
                        }
                      >
                        <div class="flex items-center gap-2 text-sm">
                          <span class="text-red-700">Xóa tài khoản này?</span>
                          <button
                            type="button"
                            disabled={deletingId() !== null}
                            class="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700 disabled:opacity-60"
                            onClick={() => handleDelete(account.id, account.email)}
                          >
                            {deletingId() === account.id ? "Đang xóa..." : "Xác nhận"}
                          </button>
                          <button
                            type="button"
                            disabled={deletingId() !== null}
                            class="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 disabled:opacity-60"
                            onClick={() => setConfirmingId(null)}
                          >
                            Hủy
                          </button>
                        </div>
                      </Show>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          )}
        </Show>
      </div>
    </main>
  );
}