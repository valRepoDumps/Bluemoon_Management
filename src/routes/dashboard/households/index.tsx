import { A, createAsync, revalidate, useAction } from "@solidjs/router";
import { createSignal, For, type JSX, Show, splitProps } from "solid-js";
import { createStore, unwrap } from "solid-js/store";
import { requireUserQuery } from "~/lib/auth";
import { createHouseholdAction, getHouseholdsQuery } from "~/lib/households";
import { getFormattedDate, getToday } from "~/utils/time";

const emptyForm = { number: "", headName: "", headPhone: "", headBirthDate: "" };
type FormKey = keyof typeof emptyForm;

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const primaryBtn =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700";

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

function Field(props: { label: string } & JSX.InputHTMLAttributes<HTMLInputElement>) {
  const [local, input] = splitProps(props, ["label"]);
  return (
    <label class="text-sm font-medium text-slate-700">
      {local.label}
      <Show when={input.required}>
        {" "}
        <span class="text-red-600">*</span>
      </Show>
      <input {...input} class={inputClass} />
    </label>
  );
}

export default function HouseholdManagementPage() {
  const user = createAsync(() => requireUserQuery());
  const households = createAsync(() => getHouseholdsQuery());
  const submitHousehold = useAction(createHouseholdAction);

  const [form, setForm] = createStore({ ...emptyForm });

  const bind = (key: FormKey) => ({
    value: form[key],
    onInput: (e: InputEvent & { currentTarget: HTMLInputElement }) =>
      setForm(key, e.currentTarget.value),
  });

  const [creating, setCreating] = createSignal(false);
  const [showForm, setShowForm] = createSignal(false);
  const [expandedId, setExpandedId] = createSignal<string | null>(null);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");

  // Narrow the { ok, data } | { ok, error } union once, so the JSX stays simple.
  const list = () => {
    const result = households();
    return result?.ok ? result.data : undefined;
  };
  const loadError = () => {
    const result = households();
    return result && !result.ok ? result.error : undefined;
  };

  const refreshHouseholds = async () => {
    setError("");
    try {
      await revalidate(getHouseholdsQuery.key);
    } catch (err) {
      setError(errorMessage(err, "Lỗi làm mới danh sách."));
    }
  };

  const createHousehold = async (event: SubmitEvent) => {
    event.preventDefault();
    if (creating()) return;
    setCreating(true);
    setError("");
    setNotice("");
    try {
      const result = await submitHousehold({ ...unwrap(form) });
      if (!result.ok) throw new Error(result.error);
      setNotice("Tạo hộ gia đình thành công!");
      setForm(emptyForm);
      setShowForm(false);
      await refreshHouseholds();
    } catch (err) {
      setError(errorMessage(err, "Đã xảy ra lỗi khi thêm hộ gia đình."));
    } finally {
      setCreating(false);
    }
  };

  const toggleExpanded = (id: string) => setExpandedId(expandedId() === id ? null : id);

  return (
    <Show when={user()}>
      {(currentUser) => (
        <main class="min-h-screen bg-slate-50 p-4 sm:p-6">
          <div class="mx-auto max-w-6xl space-y-6">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <A href="/dashboard" class="text-sm text-indigo-600 hover:underline">
                  ← Quay lại Dashboard
                </A>
                <h1 class="mt-2 text-2xl font-bold text-slate-900">Quản lý hộ gia đình</h1>
              </div>
              <button type="button" onClick={() => setShowForm(!showForm())} class={primaryBtn}>
                {showForm() ? "Đóng biểu mẫu" : "+ Thêm hộ gia đình"}
              </button>
            </div>

            <Show when={error()}>
              <div
                role="alert"
                class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error()}
              </div>
            </Show>
            <Show when={notice()}>
              <div
                role="status"
                class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
              >
                {notice()}
              </div>
            </Show>

            <Show when={showForm()}>
              <section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 class="text-lg font-semibold text-slate-900">Thông tin hộ gia đình mới</h2>
                <p class="mt-1 text-sm text-slate-500">
                  Hộ mới được tạo kèm một cư dân đầu tiên với vai trò chủ hộ.
                </p>
                <form onSubmit={createHousehold} class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    label="Số căn hộ"
                    required
                    maxLength={50}
                    placeholder="Ví dụ: 1206"
                    {...bind("number")}
                  />
                  <Field
                    label="Họ tên chủ hộ"
                    required
                    maxLength={255}
                    placeholder="Nhập họ tên chủ hộ"
                    {...bind("headName")}
                  />
                  <Field
                    label="Số điện thoại"
                    type="tel"
                    maxLength={20}
                    placeholder="Ví dụ: 0912345678"
                    {...bind("headPhone")}
                  />
                  <Field
                    label="Ngày sinh chủ hộ"
                    type="date"
                    required
                    max={getToday()}
                    {...bind("headBirthDate")}
                  />
                  <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={creating()}
                      class={`${primaryBtn} disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      {creating() ? "Đang lưu..." : "Lưu hộ gia đình"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowForm(false)}
                      class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Hủy
                    </button>
                  </div>
                </form>
              </section>
            </Show>

            <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 class="font-semibold text-slate-900">Danh sách hộ gia đình</h2>
                  <p class="mt-1 text-xs text-slate-500">
                    {list()?.length ?? 0} hộ trong cơ sở dữ liệu
                  </p>
                </div>
                <button
                  type="button"
                  onClick={refreshHouseholds}
                  class="text-sm font-medium text-indigo-600 hover:underline"
                >
                  Làm mới
                </button>
              </div>

              <Show
                when={list()}
                fallback={
                  <p
                    role={loadError() ? "alert" : undefined}
                    class={`px-5 py-8 text-center text-sm ${loadError() ? "text-red-700" : "text-slate-500"}`}
                  >
                    {loadError() ?? "Đang tải dữ liệu..."}
                  </p>
                }
              >
                {(items) => (
                  <Show
                    when={items().length > 0}
                    fallback={
                      <p class="px-5 py-10 text-center text-sm text-slate-500">
                        Chưa có hộ gia đình nào. Hãy chọn “Thêm hộ gia đình” để tạo hộ đầu tiên.
                      </p>
                    }
                  >
                    <div class="overflow-x-auto">
                      <table class="min-w-full divide-y divide-slate-200 text-sm">
                        <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                          <tr>
                            <th class="px-4 py-3">Căn hộ</th>
                            <th class="px-4 py-3">Chủ hộ</th>
                            <th class="px-4 py-3">Số điện thoại</th>
                            <th class="px-4 py-3 text-center">Cư dân</th>
                            <th class="px-4 py-3 text-right">Quản lý</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                          <For each={items()}>
                            {(household) => (
                              <>
                                <tr
                                  class="cursor-pointer hover:bg-slate-50"
                                  onClick={() => toggleExpanded(household.id)}
                                >
                                  <td class="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                                    Phòng {household.number}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-slate-700">
                                    {household.head?.name ?? "Chưa có chủ hộ"}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-slate-500">
                                    {household.head?.phoneNumber || "—"}
                                  </td>
                                  <td class="px-4 py-3 text-center">
                                    {household.residents.length}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-right">
                                    <A
                                      href={`/dashboard/households/${household.id}`}
                                      onClick={(e) => e.stopPropagation()}
                                      class="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                                    >
                                      Quản lý →
                                    </A>
                                  </td>
                                </tr>
                                <Show when={expandedId() === household.id}>
                                  <tr class="bg-indigo-50/40">
                                    <td colSpan={6} class="px-5 py-4">
                                      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <h3 class="font-semibold text-slate-800">
                                          Thông tin cư dân – căn hộ {household.number}
                                        </h3>
                                        <span
                                          class={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                            household.status === "ACTIVE"
                                              ? "bg-green-100 text-green-700"
                                              : "bg-slate-200 text-slate-600"
                                          }`}
                                        >
                                          {household.status === "ACTIVE"
                                            ? "Đang sử dụng"
                                            : "Còn trống"}
                                        </span>
                                      </div>
                                      <Show
                                        when={household.residents.length > 0}
                                        fallback={
                                          <p class="text-sm text-slate-500">
                                            Chưa có thông tin cư dân.
                                          </p>
                                        }
                                      >
                                        <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
                                          <For each={household.residents}>
                                            {(resident) => (
                                              <div class="rounded-lg border border-indigo-100 bg-white p-3">
                                                <div class="flex items-start justify-between gap-2">
                                                  <p class="font-semibold text-slate-800">
                                                    {resident.name}
                                                  </p>
                                                  <span class="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                                                    {resident.relationship}
                                                  </span>
                                                </div>
                                                <p class="mt-2 text-xs text-slate-500">
                                                  Điện thoại:{" "}
                                                  {resident.phoneNumber || "Chưa cập nhật"}
                                                </p>
                                                <p class="mt-1 text-xs text-slate-500">
                                                  Ngày sinh:{" "}
                                                  {!resident.birthDate
                                                    ? "Chưa cập nhật"
                                                    : getFormattedDate(resident.birthDate)}
                                                </p>
                                              </div>
                                            )}
                                          </For>
                                        </div>
                                      </Show>
                                    </td>
                                  </tr>
                                </Show>
                              </>
                            )}
                          </For>
                        </tbody>
                      </table>
                    </div>
                  </Show>
                )}
              </Show>
            </section>
          </div>
        </main>
      )}
    </Show>
  );
}
