import { A, createAsync, useNavigate } from "@solidjs/router";
import { createEffect, createSignal, For, Show } from "solid-js";
import { inputClass } from "~/components/PasswordField";
import { getAccountsQuery, registerAccountRequest } from "~/lib/accounts";
import { ErrorCodes } from "~/server/api/ErrorCode";
import { UserRole } from "~/types/User";
import { isValidEmail } from "~/utils/stringValidation";

const roles = Object.values(UserRole) as UserRole[];
const defaultRole = roles.find((r) => r !== UserRole.ADMIN) ?? UserRole.ADMIN;
const roleLabel = (role: UserRole) => role;

export default function RegisterPage() {
  const navigate = useNavigate();
  // Listing accounts is admin-only, so its result code also tells us who is viewing.
  const access = createAsync(() => getAccountsQuery());

  const [email, setEmail] = createSignal("");
  const [name, setName] = createSignal("");
  const [role, setRole] = createSignal<UserRole>(defaultRole);
  const [errorMessage, setErrorMessage] = createSignal<string | null>(null);
  const [submitting, setSubmitting] = createSignal(false);
  const [created, setCreated] = createSignal<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = createSignal(false);

  createEffect(() => {
    if (access()?.code === ErrorCodes.UNAUTHENTICATED) {
      navigate("/login", { replace: true });
    }
  });

  const handleSubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    if (submitting()) return;

    const trimmedEmail = email().trim();
    if (!isValidEmail(trimmedEmail)) {
      setErrorMessage("Định dạng email không hợp lệ.");
      return;
    }

    setErrorMessage(null);
    setCreated(null);
    setCopied(false);
    setSubmitting(true);

    try {
      const result = await registerAccountRequest({
        email: trimmedEmail,
        name: name().trim() || undefined,
        role: role(),
      });
      const { account, temporaryPassword, message } = result.data;

      if (result.code !== ErrorCodes.SUCCESS || !account || !temporaryPassword) {
        setErrorMessage(message ?? "Không thể tạo tài khoản.");
        return;
      }

      setCreated({ email: account.email, password: temporaryPassword });
      setEmail("");
      setName("");
      setRole(() => defaultRole);
    } catch {
      setErrorMessage("Không thể kết nối đến máy chủ. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  const copyPassword = async (password: string) => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      setErrorMessage("Không thể sao chép. Vui lòng chọn và sao chép thủ công.");
    }
  };

  return (
    <main class="min-h-[calc(100vh-3.5rem)] bg-gray-50 flex items-center justify-center px-4 py-12">
      <div class="w-full max-w-md bg-white rounded-lg shadow-sm border border-gray-100 p-8">
        <div class="mb-6 text-center">
          <h1 class="text-2xl font-bold text-gray-800">Tạo tài khoản</h1>
          <p class="mt-1.5 text-sm text-gray-500">Hệ Thống Quản Lý Chung Cư BlueMoon</p>
        </div>

        <Show when={errorMessage()}>
          <div
            role="alert"
            class="mb-5 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
          >
            {errorMessage()}
          </div>
        </Show>

        {/* Kept outside the access check so a list refresh can never hide the password. */}
        <Show when={created()}>
          {(account) => (
            <div
              role="status"
              class="mb-5 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800"
            >
              <p>
                Đã tạo tài khoản <strong class="break-all">{account().email}</strong>.
              </p>
              <p class="mt-2">Mật khẩu tạm thời:</p>
              <div class="mt-1 flex items-center gap-2">
                <code class="flex-1 select-all break-all rounded bg-white px-2 py-1 font-mono">
                  {account().password}
                </code>
                <button
                  type="button"
                  class="rounded border border-green-300 bg-white px-3 py-1 font-medium"
                  onClick={() => copyPassword(account().password)}
                >
                  {copied() ? "Đã chép" : "Sao chép"}
                </button>
              </div>
              <p class="mt-2 text-xs">
                Mật khẩu chỉ hiển thị một lần. Hãy gửi cho người dùng trước khi rời trang.
              </p>
            </div>
          )}
        </Show>

        <Show when={access()} fallback={<p class="text-center text-sm text-gray-500">Đang tải...</p>}>
          {(result) => (
            <Show
              when={result().code === ErrorCodes.SUCCESS}
              fallback={
                <div class="text-center text-sm text-gray-600">
                  <p>{result().data.message}</p>
                  <A href="/" class="mt-3 inline-block font-medium text-indigo-600">
                    Về trang chủ
                  </A>
                </div>
              }
            >
              <form onSubmit={handleSubmit} class="space-y-5" noValidate>
                <div>
                  <label for="register-email" class="mb-1.5 block text-sm font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    id="register-email"
                    type="email"
                    autocomplete="off"
                    placeholder="name@bluemoon.com"
                    maxLength={255}
                    required
                    value={email()}
                    disabled={submitting()}
                    class={inputClass}
                    onInput={(e) => setEmail(e.currentTarget.value)}
                  />
                </div>

                <div>
                  <label for="register-name" class="mb-1.5 block text-sm font-medium text-slate-700">
                    Họ tên (không bắt buộc)
                  </label>
                  <input
                    id="register-name"
                    type="text"
                    autocomplete="off"
                    maxLength={255}
                    value={name()}
                    disabled={submitting()}
                    class={inputClass}
                    onInput={(e) => setName(e.currentTarget.value)}
                  />
                </div>

                <div>
                  <label for="register-role" class="mb-1.5 block text-sm font-medium text-slate-700">
                    Vai trò
                  </label>
                  <select
                    id="register-role"
                    disabled={submitting()}
                    class={inputClass}
                    onChange={(e) => {
                      const value = e.currentTarget.value;
                      const next = roles.find((r) => String(r) === value);
                      if (next !== undefined) setRole(() => next);
                    }}
                  >
                    <For each={roles}>
                      {(r) => (
                        <option value={r} selected={r === role()}>
                          {roleLabel(r)}
                        </option>
                      )}
                    </For>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={submitting()}
                  class="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 transition"
                >
                  {submitting() ? "Đang tạo..." : "Tạo tài khoản"}
                </button>
              </form>
            </Show>
          )}
        </Show>
      </div>
    </main>
  );
}