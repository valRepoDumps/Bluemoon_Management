import { A, createAsync, revalidate, useAction } from "@solidjs/router";
import { createEffect, createMemo, createSignal, For, type JSX, Show, splitProps } from "solid-js";
import { createStore, unwrap } from "solid-js/store";
import { requireUserQuery } from "~/lib/auth";
import {
  filterFees,
  getAvailableYears,
  getRemainingAmount,
  Quarter,
  type QuarterFilter,
  type StatusFilter,
} from "~/lib/fee-filters";
import { createFeeAction, deleteFeeAction, getFeesQuery } from "~/lib/fees";
import { getHouseholdsQuery } from "~/lib/households";
import type { FeeView } from "~/server/service/fees";
import { FeeStatus } from "~/types/Payments";
import { UserRole } from "~/types/User";

const emptyForm = { householdId: "", feeName: "", amountDue: "", dueDate: "" };
type FormKey = keyof typeof emptyForm;

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const primaryBtn =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition";

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

const formatCurrency = (amount: number) => `${amount.toLocaleString("vi-VN")} đ`;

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

export default function FeeManagementPage() {
  const user = createAsync(() => requireUserQuery());
  const fees = createAsync(() => getFeesQuery());
  const households = createAsync(() => getHouseholdsQuery());
  const submitFee = useAction(createFeeAction);
  const submitDeletion = useAction(deleteFeeAction);

  const [form, setForm] = createStore({ ...emptyForm });
  const [creating, setCreating] = createSignal(false);
  const [deletingId, setDeletingId] = createSignal<FeeView["id"] | null>(null);
  const [showForm, setShowForm] = createSignal(false);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");
  const [quarterFilter, setQuarterFilter] = createSignal<QuarterFilter>("ALL");
  const [yearFilter, setYearFilter] = createSignal<string>("ALL");
  const [statusFilter, setStatusFilter] = createSignal<StatusFilter>("ALL");

  const bind = (key: FormKey) => ({
    value: form[key],
    onInput: (e: InputEvent & { currentTarget: HTMLInputElement }) =>
      setForm(key, e.currentTarget.value),
  });

  const feeList = () => {
    const result = fees();
    return result?.ok ? result.data : undefined;
  };
  const availableYears = createMemo(() => getAvailableYears(feeList() ?? []));
  const filteredFees = createMemo(() =>
    filterFees(feeList() ?? [], {
      quarter: quarterFilter(),
      year: yearFilter(),
      status: statusFilter(),
    }),
  );
  const hasActiveFilters = () =>
    quarterFilter() !== "ALL" || yearFilter() !== "ALL" || statusFilter() !== "ALL";
  const resetFilters = () => {
    setQuarterFilter("ALL");
    setYearFilter("ALL");
    setStatusFilter("ALL");
  };
  createEffect(() => {
    const years = availableYears();
    if (yearFilter() !== "ALL" && !years.includes(yearFilter())) {
      setYearFilter("ALL");
    }
  });
  const loadError = () => {
    const result = fees();
    return result && !result.ok ? result.error : undefined;
  };
  const householdList = () => {
    const result = households();
    return result?.ok ? result.data : [];
  };

  const canDelete = () => {
    const role = user()?.role;
    return role === UserRole.ADMIN || role === UserRole.MANAGER || role === UserRole.STAFF;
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

  const deleteFee = async (fee: FeeView) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa khoản phí "${fee.feeName}" của phòng ${fee.householdNumber}?`,
    );
    if (!confirmed || deletingId()) return;

    setDeletingId(fee.id);
    setError("");
    setNotice("");
    try {
      const result = await submitDeletion({ feeId: fee.id });
      if (!result.ok) throw new Error(result.error);
      setNotice(`Đã xóa khoản phí "${fee.feeName}".`);
      await refreshFees();
    } catch (err) {
      setError(errorMessage(err, "Đã xảy ra lỗi khi xóa khoản phí."));
    } finally {
      setDeletingId(null);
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
                <h1 class="mt-2 text-2xl font-bold text-slate-900">Quản lý khoản phí</h1>
                <p class="mt-1 text-sm text-slate-500">
                  Xin chào {currentUser().name}. Tại đây bạn có thể ghi nhận khoản phí mới và theo
                  dõi tình trạng thu phí.
                </p>
              </div>
              <button type="button" onClick={() => setShowForm(!showForm())} class={primaryBtn}>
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
                <h2 class="text-lg font-semibold text-slate-900">Ghi nhận khoản phí mới</h2>
                <p class="mt-1 text-sm text-slate-500">
                  Chọn hộ gia đình và nhập thông tin khoản phí cần thu.
                </p>
                <form onSubmit={createFee} class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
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

                  <Field label="Hạn đóng" type="date" required {...bind("dueDate")} />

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
              <div class="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 class="font-semibold text-slate-900">Danh sách khoản phí</h2>
                  <p class="mt-1 text-xs text-slate-500">
                    Hiển thị {filteredFees().length} / {feeList()?.length ?? 0} khoản phí (phân loại
                    quý theo hạn đóng)
                  </p>
                </div>
                <div class="flex items-center gap-3">
                  <Show when={hasActiveFilters()}>
                    <button
                      type="button"
                      onClick={resetFilters}
                      class="text-sm font-medium text-slate-600 hover:text-slate-900 hover:underline"
                    >
                      Xóa bộ lọc
                    </button>
                  </Show>
                  <button
                    type="button"
                    onClick={refreshFees}
                    class="text-sm font-medium text-indigo-600 hover:underline"
                  >
                    Làm mới
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3 sm:grid-cols-3">
                <label class="text-xs font-medium text-slate-600">
                  Quý (theo hạn đóng)
                  <select
                    aria-label="Lọc theo quý"
                    value={quarterFilter()}
                    onChange={(e) => setQuarterFilter(e.currentTarget.value as QuarterFilter)}
                    class={inputClass}
                  >
                    <option value="ALL">Tất cả các quý</option>
                    <option value={Quarter.Q1}>Quý 1 (Tháng 1 - 3)</option>
                    <option value={Quarter.Q2}>Quý 2 (Tháng 4 - 6)</option>
                    <option value={Quarter.Q3}>Quý 3 (Tháng 7 - 9)</option>
                    <option value={Quarter.Q4}>Quý 4 (Tháng 10 - 12)</option>
                  </select>
                </label>

                <label class="text-xs font-medium text-slate-600">
                  Năm
                  <select
                    aria-label="Lọc theo năm"
                    value={yearFilter()}
                    onChange={(e) => setYearFilter(e.currentTarget.value)}
                    class={inputClass}
                  >
                    <option value="ALL">Tất cả các năm</option>
                    <For each={availableYears()}>
                      {(year) => <option value={year}>Năm {year}</option>}
                    </For>
                  </select>
                </label>

                <label class="text-xs font-medium text-slate-600">
                  Trạng thái thanh toán
                  <select
                    aria-label="Lọc theo trạng thái"
                    value={statusFilter()}
                    onChange={(e) => setStatusFilter(e.currentTarget.value as StatusFilter)}
                    class={inputClass}
                  >
                    <option value="ALL">Tất cả trạng thái</option>
                    <option value="PAID">Đã đóng</option>
                    <option value="UNPAID_GROUP">
                      Chưa đóng đủ (Chưa đóng / Một phần / Quá hạn)
                    </option>
                  </select>
                </label>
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
                        Chưa có khoản phí nào. Hãy chọn “Thêm khoản phí” để ghi nhận khoản phí đầu
                        tiên.
                      </p>
                    }
                  >
                    <Show
                      when={filteredFees().length > 0}
                      fallback={
                        <div class="px-5 py-10 text-center text-sm text-slate-500">
                          <p>Không có khoản phí nào phù hợp với bộ lọc hiện tại.</p>
                          <button
                            type="button"
                            onClick={resetFilters}
                            class="mt-2 font-medium text-indigo-600 hover:underline"
                          >
                            Đặt lại bộ lọc
                          </button>
                        </div>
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
                              <th class="px-4 py-3 text-right">Còn thiếu</th>
                              <th class="px-4 py-3">Hạn đóng</th>
                              <th class="px-4 py-3 text-center">Trạng thái</th>
                              <th class="px-4 py-3 text-center">Hành Động</th>
                            </tr>
                          </thead>
                          <tbody class="divide-y divide-slate-100">
                            <For each={filteredFees()}>
                              {(fee) => {
                                const remaining = getRemainingAmount(fee);
                                return (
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
                                    <td
                                      class={`whitespace-nowrap px-4 py-3 text-right font-medium ${
                                        remaining > 0 ? "text-red-600" : "text-slate-500"
                                      }`}
                                    >
                                      {formatCurrency(remaining)}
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
                                    <td class="whitespace-nowrap px-4 py-3 text-center">
                                      <div class="flex items-center justify-center gap-2">
                                        <a
                                          type="button"
                                          href={"/dashboard/fees/" + fee.id}
                                          title="Mở"
                                          aria-label="Mở"
                                          class="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                        >
                                          <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            viewBox="0 0 16 16"
                                            fill="currentColor"
                                            class="size-4"
                                          >
                                            <path
                                              fill-rule="evenodd"
                                              d="M2 8a.75.75 0 0 1 .75-.75h8.69L8.22 4.03a.75.75 0 0 1 1.06-1.06l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 0 1-1.06-1.06l3.22-3.22H2.75A.75.75 0 0 1 2 8Z"
                                              clip-rule="evenodd"
                                            />
                                          </svg>
                                        </a>
                                        <Show when={canDelete()}>
                                          <button
                                            type="button"
                                            disabled={deletingId() !== null || fee.paidAmount > 0}
                                            title={
                                              fee.paidAmount > 0
                                                ? "Khoản phí đã có thanh toán, không thể xóa"
                                                : "Xóa"
                                            }
                                            onClick={() => deleteFee(fee)}
                                            class="rounded border border-red-200 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                                          >
                                            {deletingId() === fee.id ? "Đang xóa..." : "Xóa"}
                                          </button>
                                        </Show>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              }}
                            </For>
                          </tbody>
                        </table>
                      </div>
                    </Show>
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
