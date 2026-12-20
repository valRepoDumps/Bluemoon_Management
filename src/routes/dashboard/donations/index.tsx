import { A, createAsync, revalidate, useAction } from "@solidjs/router";
import { createMemo, createSignal, For, Show } from "solid-js";
import { createStore, unwrap } from "solid-js/store";
import { requireUserQuery } from "~/lib/auth";
import { getContributionsQuery } from "~/lib/contributions";
import {
  createDonationAction,
  deleteDonationAction,
  getDonationsQuery,
} from "~/lib/donations";
import type { Donation } from "~/types/Payments";
import { UserRole } from "~/types/User";
import { getFormattedCurrency } from "~/utils/currency";
import { getFormattedDate, getToday } from "~/utils/time";

type StatusFilter = "ALL" | "UPCOMING" | "ONGOING" | "ENDED";

// Lowercase + strip Vietnamese diacritics so "dong gop" matches "Đóng góp".
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase();

const emptyForm = { name: "", startDate: "", endDate: "" };
type FormKey = keyof typeof emptyForm;

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const primaryBtn =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700";

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export default function DonationManagementPage() {
  const user = createAsync(() => requireUserQuery());
  const donations = createAsync(() => getDonationsQuery());
  const contributions = createAsync(() => getContributionsQuery());
  const submitDonation = useAction(createDonationAction);
  const submitDeletion = useAction(deleteDonationAction);

  const [form, setForm] = createStore({ ...emptyForm });
  const [creating, setCreating] = createSignal(false);
  const [refreshing, setRefreshing] = createSignal(false);
  const [deletingId, setDeletingId] = createSignal<string | null>(null);
  const [showForm, setShowForm] = createSignal(false);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");

  const bind = (key: FormKey) => ({
    value: form[key],
    onInput: (event: InputEvent & { currentTarget: HTMLInputElement }) =>
      setForm(key, event.currentTarget.value),
  });

  const donationList = () => {
    const result = donations();
    return result?.ok ? result.data : undefined;
  };
  const loadError = () => {
    const result = donations();
    return result && !result.ok ? result.error : undefined;
  };
  const contributionList = () => {
    const result = contributions();
    return result?.ok ? result.data : [];
  };
  const canCreate = () => {
    const role = user()?.role;
    return role === UserRole.ADMIN || role === UserRole.MANAGER || role === UserRole.STAFF;
  };

  // Per-campaign aggregates computed from the contribution list.
  const stats = createMemo(() => {
    const map = new Map<string, { count: number; total: number; households: Set<string> }>();
    for (const c of contributionList()) {
      const key = String(c.donationId);
      const s = map.get(key) ?? { count: 0, total: 0, households: new Set<string>() };
      s.count += 1;
      s.total += c.amount;
      s.households.add(String(c.householdId));
      map.set(key, s);
    }
    return map;
  });
  const statOf = (id: string) => {
    const s = stats().get(String(id));
    return { count: s?.count ?? 0, total: s?.total ?? 0, households: s?.households.size ?? 0 };
  };

  // ---- Search / filter ----
  const [search, setSearch] = createSignal("");
  const [statusFilter, setStatusFilter] = createSignal<StatusFilter>("ALL");
  const [fromDate, setFromDate] = createSignal("");
  const [toDate, setToDate] = createSignal("");

  const filteredDonations = createMemo(() => {
    const q = normalize(search().trim());
    const from = fromDate();
    const to = toDate();
    const status = statusFilter();
    const today = getToday();
    return (donationList() ?? []).filter((d) => {
      if (q && !normalize(d.name).includes(q)) return false;

      const start = (d.start_date ?? "").slice(0, 10);
      const end = (d.end_date ?? "").slice(0, 10);

      if (status !== "ALL") {
        const current: StatusFilter =
          start > today ? "UPCOMING" : end && end < today ? "ENDED" : "ONGOING";
        if (current !== status) return false;
      }
      // Campaign overlaps the selected [from, to] range.
      if (to && start > to) return false;
      if (from && end && end < from) return false;
      return true;
    });
  });

  const hasActiveFilters = () =>
    search() !== "" || statusFilter() !== "ALL" || fromDate() !== "" || toDate() !== "";
  const resetFilters = () => {
    setSearch("");
    setStatusFilter("ALL");
    setFromDate("");
    setToDate("");
  };

  const grandTotal = createMemo(() => contributionList().reduce((sum, c) => sum + c.amount, 0));

  const refreshAll = async () => {
    if (refreshing()) return;
    setRefreshing(true);
    setError("");
    try {
      await revalidate([getDonationsQuery.key, getContributionsQuery.key], true);
    } catch (err) {
      setError(errorMessage(err, "Lỗi làm mới danh sách đợt đóng góp."));
    } finally {
      setRefreshing(false);
    }
  };

  const createDonation = async (event: SubmitEvent) => {
    event.preventDefault();
    if (creating()) return;

    setCreating(true);
    setError("");
    setNotice("");
    try {
      const result = await submitDonation({ ...unwrap(form) });
      if (!result.ok) throw new Error(result.error);
      setNotice("Tạo đợt đóng góp thành công!");
      setForm(emptyForm);
      setShowForm(false);
      await refreshAll();
    } catch (err) {
      setError(errorMessage(err, "Đã xảy ra lỗi khi tạo đợt đóng góp."));
    } finally {
      setCreating(false);
    }
  };

  const deleteDonation = async (donation: Donation) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa đợt đóng góp "${donation.name}"? Đợt đã có khoản đóng góp liên quan sẽ không thể xóa.`,
    );
    if (!confirmed || deletingId()) return;

    setDeletingId(donation.donation_id);
    setError("");
    setNotice("");
    try {
      const result = await submitDeletion({ donationId: donation.donation_id });
      if (!result.ok) throw new Error(result.error);
      setNotice(`Đã xóa đợt đóng góp "${donation.name}".`);
      await refreshAll();
    } catch (err) {
      setError(errorMessage(err, "Đã xảy ra lỗi khi xóa đợt đóng góp."));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Show
      when={user()}
      fallback={
        <div class="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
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
                <h1 class="mt-2 text-2xl font-bold text-slate-900">Đợt đóng góp</h1>
                <p class="mt-1 text-sm text-slate-500">
                  Xin chào {currentUser().name}. Tạo đợt đóng góp, mở từng đợt để xem các khoản đóng
                  góp, ghi nhận và lấy mã QR chuyển khoản.
                </p>
              </div>
              <Show when={canCreate()}>
                <button type="button" onClick={() => setShowForm(!showForm())} class={primaryBtn}>
                  {showForm() ? "Đóng biểu mẫu" : "+ Thêm đợt đóng góp"}
                </button>
              </Show>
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

            <Show when={showForm() && canCreate()}>
              <section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 class="text-lg font-semibold text-slate-900">Tạo đợt đóng góp mới</h2>
                <form
                  onSubmit={createDonation}
                  class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2"
                >
                  <label class="text-sm font-medium text-slate-700 sm:col-span-2">
                    Tên đợt đóng góp <span class="text-red-600">*</span>
                    <input
                      type="text"
                      required
                      maxLength={255}
                      placeholder="Ví dụ: Mua camera an ninh"
                      class={inputClass}
                      {...bind("name")}
                    />
                  </label>
                  <label class="text-sm font-medium text-slate-700">
                    Ngày bắt đầu <span class="text-red-600">*</span>
                    <input type="date" required class={inputClass} {...bind("startDate")} />
                  </label>
                  <label class="text-sm font-medium text-slate-700">
                    Ngày kết thúc
                    <input
                      type="date"
                      min={form.startDate || undefined}
                      class={inputClass}
                      {...bind("endDate")}
                    />
                  </label>
                  <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={creating()}
                      class={`${primaryBtn} disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      {creating() ? "Đang lưu..." : "Lưu đợt đóng góp"}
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

            <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Số đợt đóng góp
                </p>
                <p class="mt-2 text-2xl font-bold text-slate-900">{donationList()?.length ?? 0}</p>
              </div>
              <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Tổng số giao dịch
                </p>
                <p class="mt-2 text-2xl font-bold text-slate-900">{contributionList().length}</p>
              </div>
              <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Tổng tiền đã đóng góp
                </p>
                <p class="mt-2 text-2xl font-bold text-indigo-600">
                  {getFormattedCurrency(grandTotal())}
                </p>
              </div>
            </section>

            <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 class="font-semibold text-slate-900">Danh sách đợt đóng góp</h2>
                  <p class="mt-1 text-xs text-slate-500">
                    Hiển thị {filteredDonations().length} / {donationList()?.length ?? 0} đợt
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
                    onClick={refreshAll}
                    disabled={refreshing()}
                    aria-busy={refreshing()}
                    class="text-sm font-medium text-indigo-600 hover:underline disabled:cursor-wait disabled:opacity-60"
                  >
                    {refreshing() ? "Đang làm mới..." : "Làm mới"}
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3 sm:grid-cols-4">
                <label class="text-xs font-medium text-slate-600">
                  Tìm theo tên
                  <input
                    type="search"
                    aria-label="Tìm theo tên đợt đóng góp"
                    placeholder="Nhập tên đợt..."
                    value={search()}
                    onInput={(e) => setSearch(e.currentTarget.value)}
                    class={inputClass}
                  />
                </label>
                <label class="text-xs font-medium text-slate-600">
                  Trạng thái
                  <select
                    aria-label="Lọc theo trạng thái"
                    value={statusFilter()}
                    onChange={(e) => setStatusFilter(e.currentTarget.value as StatusFilter)}
                    class={inputClass}
                  >
                    <option value="ALL">Tất cả trạng thái</option>
                    <option value="ONGOING">Đang diễn ra</option>
                    <option value="UPCOMING">Sắp diễn ra</option>
                    <option value="ENDED">Đã kết thúc</option>
                  </select>
                </label>
                <label class="text-xs font-medium text-slate-600">
                  Từ ngày
                  <input
                    type="date"
                    aria-label="Từ ngày"
                    value={fromDate()}
                    onInput={(e) => setFromDate(e.currentTarget.value)}
                    class={inputClass}
                  />
                </label>
                <label class="text-xs font-medium text-slate-600">
                  Đến ngày
                  <input
                    type="date"
                    aria-label="Đến ngày"
                    value={toDate()}
                    onInput={(e) => setToDate(e.currentTarget.value)}
                    class={inputClass}
                  />
                </label>
              </div>

              <Show
                when={donationList()}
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
                        Chưa có đợt đóng góp nào. Hãy chọn “Thêm đợt đóng góp” để tạo đợt đầu tiên.
                      </p>
                    }
                  >
                    <Show
                      when={filteredDonations().length > 0}
                      fallback={
                        <div class="px-5 py-10 text-center text-sm text-slate-500">
                          <p>Không có đợt đóng góp nào phù hợp với bộ lọc hiện tại.</p>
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
                            <th class="px-4 py-3">Tên đợt đóng góp</th>
                            <th class="px-4 py-3">Ngày bắt đầu</th>
                            <th class="px-4 py-3">Ngày kết thúc</th>
                            <th class="px-4 py-3 text-right">Số hộ</th>
                            <th class="px-4 py-3 text-right">Số lượt</th>
                            <th class="px-4 py-3 text-right">Tổng đã góp</th>
                            <th class="px-4 py-3 text-center">Hành động</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                          <For each={filteredDonations()}>
                            {(donation) => {
                              const s = () => statOf(donation.donation_id);
                              return (
                                <tr class="hover:bg-slate-50">
                                  <td class="px-4 py-3 font-medium text-slate-900">
                                    {donation.name}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                                    {getFormattedDate(donation.start_date, "Không thời hạn")}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                                    {getFormattedDate(donation.end_date, "Không thời hạn")}
                                  </td>
                                  <td class="px-4 py-3 text-right text-slate-600">
                                    {s().households}
                                  </td>
                                  <td class="px-4 py-3 text-right text-slate-600">{s().count}</td>
                                  <td class="whitespace-nowrap px-4 py-3 text-right font-semibold text-indigo-600">
                                    {getFormattedCurrency(s().total)}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-center">
                                    <div class="flex items-center justify-center gap-2">
                                      <A
                                        href={"/dashboard/donations/" + donation.donation_id}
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
                                      </A>
                                      <Show when={canCreate()}>
                                        <button
                                          type="button"
                                          disabled={
                                            deletingId() !== null || refreshing() || s().count > 0
                                          }
                                          title={
                                            s().count > 0
                                              ? "Đợt đã có khoản đóng góp, không thể xóa"
                                              : "Xóa"
                                          }
                                          onClick={() => deleteDonation(donation)}
                                          class="rounded border border-red-200 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                          {deletingId() === donation.donation_id
                                            ? "Đang xóa..."
                                            : "Xóa"}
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