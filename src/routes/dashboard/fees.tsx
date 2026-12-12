import { A, createAsync, revalidate, useAction } from "@solidjs/router";
import { createSignal, For, type JSX, Show, splitProps } from "solid-js";
import { createStore, unwrap } from "solid-js/store";
import { requireUserQuery } from "~/lib/auth";
import { createFeeAction, getFeesQuery } from "~/lib/fees";
import { getHouseholdsQuery } from "~/lib/households";
import { FeeStatus } from "~/types/Payments";

const emptyForm = { householdId: "", feeName: "", amountDue: "", dueDate: "" };
type FormKey = keyof typeof emptyForm;

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const primaryBtn =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition";

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

const formatCurrency = (amount: number) =>
  `${amount.toLocaleString("vi-VN")} đ`;

const formatDate = (value: string) => {
  if (!value) return "Chưa cập nhật";
  const [y, m, d] = value.split("-");
  return d ? `${d}/${m}/${y}` : value;
};

const statusBadgeClass = (status: FeeStatus) => {
  switch (status) {
    case FeeStatus.PAID:
      return "bg-green-100 text-green-700";
    case FeeStatus.PARTIAL:
      return "bg-amber-100 text-amber-700";
    case FeeStatus.OVERDUE:
      return "bg-red-100 text-red-700";
    default:
      return "bg-slate-100 text-slate-700";
  }
};

function Field(
  props: { label: string } & JSX.InputHTMLAttributes<HTMLInputElement>,
) {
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

export default function FeeManagementPage() {
  const user = createAsync(() => requireUserQuery());
  const fees = createAsync(() => getFeesQuery());
  const households = createAsync(() => getHouseholdsQuery());
  const submitFee = useAction(createFeeAction);

  const [form, setForm] = createStore({ ...emptyForm });
  const [creating, setCreating] = createSignal(false);
  const [showForm, setShowForm] = createSignal(false);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");

  const bind = (key: FormKey) => ({
    value: form[key],
    onInput: (e: InputEvent & { currentTarget: HTMLInputElement }) =>
      setForm(key, e.currentTarget.value),
  });

  const feeList = () => {
    const result = fees();
    return result?.ok ? result.data : undefined;
  };
  const loadError = () => {
    const result = fees();
    return result && !result.ok ? result.error : undefined;
  };
  const householdList = () => {
    const result = households();
    return result?.ok ? result.data : [];
  };

  const refreshFees = async () => {
    setError("");
    try {
      await revalidate(getFeesQuery.key);
    } catch (err) {
      setError(errorMessage(err, "Lỗi làm mới danh sách khoản phí."));
    }
  };

  const createFee = async (event: SubmitEvent) => {
    event.preventDefault();
    if (creating()) return;
    setCreating(true);
    setError("");
    setNotice("");
    try {
      const result = await submitFee({ ...unwrap(form) });
      if (!result.ok) throw new Error(result.error);
      setNotice("Ghi nhận khoản phí thành công!");
      setForm(emptyForm);
      setShowForm(false);
      await refreshFees();
    } catch (err) {
      setError(errorMessage(err, "Đã xảy ra lỗi khi thêm khoản phí."));
    } finally {
      setCreating(false);
    }
  };

  return (
    <Show
      when={user()}
      fallback={
        <div class="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
          Đang kiểm tra phiên đăng nhập...
        </div>
      }
    >
      {(currentUser) => (
        <main class="min-h-screen bg-slate-50 p-4 sm:p-6">
          <div class="mx-auto max-w-6xl space-y-6">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <A href="/dashboard" class="text-sm text-indigo-600 hover:underline">
                  ← Quay lại Dashboard
                </A>
                <h1 class="mt-2 text-2xl font-bold text-slate-900">
                  Quản lý khoản phí
                </h1>
                <p class="mt-1 text-sm text-slate-500">
                  Xin chào {currentUser().name}. Tại đây bạn có thể ghi nhận khoản phí mới và theo dõi tình trạng thu phí.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowForm(!showForm())}
                class={primaryBtn}
              >
                {showForm() ? "Đóng biểu mẫu" : "+ Thêm khoản phí"}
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
                <h2 class="text-lg font-semibold text-slate-900">
                  Ghi nhận khoản phí mới
                </h2>
                <p class="mt-1 text-sm text-slate-500">
                  Chọn hộ gia đình và nhập thông tin khoản phí cần thu.
                </p>
                <form
                  onSubmit={createFee}
                  class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2"
                >
                  <label class="text-sm font-medium text-slate-700">
                    Hộ gia đình <span class="text-red-600">*</span>
                    <select
                      required
                      value={form.householdId}
                      onChange={(e) => setForm("householdId", e.currentTarget.value)}
                      class={inputClass}
                    >
                      <option value="">-- Chọn căn hộ --</option>
                      <For each={householdList()}>
                        {(h) => (
                          <option value={h.id}>
                            Phòng {h.number} — {h.head?.name ?? "Chưa có chủ hộ"}
                          </option>
                        )}
                      </For>
                    </select>
                  </label>

                  <Field
                    label="Tên khoản phí"
                    required
                    maxLength={255}
                    placeholder="Ví dụ: Phí quản lý tháng 12/2026"
                    {...bind("feeName")}
                  />

                  <Field
                    label="Số tiền phải đóng (VND)"
                    type="number"
                    min="0"
                    step="1"
                    required
                    placeholder="Ví dụ: 850000"
                    {...bind("amountDue")}
                  />

                  <Field
                    label="Hạn đóng"
                    type="date"
                    required
                    {...bind("dueDate")}
                  />

                  <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={creating()}
                      class={`${primaryBtn} disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      {creating() ? "Đang lưu..." : "Lưu khoản phí"}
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
                  <h2 class="font-semibold text-slate-900">Danh sách khoản phí</h2>
                  <p class="mt-1 text-xs text-slate-500">
                    {feeList()?.length ?? 0} khoản phí trong cơ sở dữ liệu
                  </p>
                </div>
                <button
                  type="button"
                  onClick={refreshFees}
                  class="text-sm font-medium text-indigo-600 hover:underline"
                >
                  Làm mới
                </button>
              </div>

              <Show
                when={feeList()}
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
                        Chưa có khoản phí nào. Hãy chọn “Thêm khoản phí” để ghi nhận khoản phí đầu tiên.
                      </p>
                    }
                  >
                    <div class="overflow-x-auto">
                      <table class="min-w-full divide-y divide-slate-200 text-sm">
                        <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                          <tr>
                            <th class="px-4 py-3">Căn hộ</th>
                            <th class="px-4 py-3">Tên khoản phí</th>
                            <th class="px-4 py-3 text-right">Phải đóng</th>
                            <th class="px-4 py-3 text-right">Đã đóng</th>
                            <th class="px-4 py-3">Hạn đóng</th>
                            <th class="px-4 py-3 text-center">Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                          <For each={items()}>
                            {(fee) => (
                              <tr class="hover:bg-slate-50">
                                <td class="whitespace-nowrap px-4 py-3 font-semibold text-indigo-600">
                                  Phòng {fee.householdNumber}
                                </td>
                                <td class="px-4 py-3 font-medium text-slate-900">
                                  {fee.feeName}
                                </td>
                                <td class="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-900">
                                  {formatCurrency(fee.amountDue)}
                                </td>
                                <td class="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                                  {formatCurrency(fee.paidAmount)}
                                </td>
                                <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                                  {formatDate(fee.dueDate)}
                                </td>
                                <td class="whitespace-nowrap px-4 py-3 text-center">
                                  <span
                                    class={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(fee.status)}`}
                                  >
                                    {fee.status}
                                  </span>
                                </td>
                              </tr>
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
