import { A, createAsync, revalidate, useAction } from "@solidjs/router";
import { createMemo, createSignal, For, Show } from "solid-js";
import { createStore, unwrap } from "solid-js/store";
import { requireUserQuery } from "~/lib/auth";
import {
  filterContributions,
  getCampaignParticipation,
  summarizeByCampaign,
  summarizeByHousehold,
} from "~/lib/contribution-filters";
import {
  createContributionAction,
  getContributionsQuery,
} from "~/lib/contributions";
import { getDonationsQuery } from "~/lib/donations";
import { getHouseholdsQuery } from "~/lib/households";
import type { DonationID, HouseHoldID } from "~/types/Ids";
import { UserRole } from "~/types/User";
import { getFormattedCurrency } from "~/utils/currency";

import {
  getFormattedDate,
  getToday,
  isValidDate,
  isValidDateTime,
  toDate as fromISODateTimeToDate,
} from "~/utils/time";

const createEmptyForm = () => ({
  donationId: "",
  householdId: "",
  amount: "",
  contributionDate: getToday(),
});

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const primaryBtn =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700";

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

export default function ContributionTrackingPage() {
  const user = createAsync(() => requireUserQuery());
  const contributions = createAsync(() => getContributionsQuery());
  const donations = createAsync(() => getDonationsQuery());
  const households = createAsync(() => getHouseholdsQuery());
  const submitContribution = useAction(createContributionAction);

  const [form, setForm] = createStore(createEmptyForm());
  const [showForm, setShowForm] = createSignal(false);
  const [creating, setCreating] = createSignal(false);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");

  const [donationFilter, setDonationFilter] = createSignal("ALL");
  const [householdFilter, setHouseholdFilter] = createSignal("ALL");
  const [fromDate, setFromDate] = createSignal("");
  const [toDate, setToDate] = createSignal("");

  const contributionList = () => {
    const res = contributions();
    return res?.ok ? res.data : undefined;
  };
  const loadError = () => {
    const res = contributions();
    return res && !res.ok ? res.error : undefined;
  };
  const donationList = () => {
    const res = donations();
    return res?.ok ? res.data : [];
  };
  const householdList = () => {
    const res = households();
    return res?.ok ? res.data : [];
  };

  const canCreate = () => {
    const role = user()?.role;
    return (
      role === UserRole.ADMIN ||
      role === UserRole.MANAGER ||
      role === UserRole.STAFF
    );
  };

  const selectedCampaignInForm = createMemo(() =>
    donationList().find((d) => d.donation_id === form.donationId),
  );

const outOfCampaignRangeWarning = createMemo(() => {
  const campaign = selectedCampaignInForm();
  const date = form.contributionDate;

  if (!campaign || !isValidDate(date)) return "";

  const start = fromISODateTimeToDate(campaign.start_date);
  const end =
    campaign.end_date && isValidDateTime(campaign.end_date)
      ? fromISODateTimeToDate(campaign.end_date)
      : "";

  if (date < start || (end && date > end)) {
    return `Lưu ý: Ngày đóng góp nằm ngoài thời hạn đợt (${getFormattedDate(start)} – ${getFormattedDate(end, "Không thời hạn")}). 
      Hệ thống vẫn cho phép ghi nhận để hỗ trợ nhập bù dữ liệu.`;
  }
  return "";
});

  const filteredContributions = createMemo(() =>
    filterContributions(contributionList() ?? [], {
      donationId: donationFilter(),
      householdId: householdFilter(),
      fromDate: fromDate(),
      toDate: toDate(),
    }),
  );

  const totalAmount = createMemo(() =>
    filteredContributions().reduce((sum, item) => sum + item.amount, 0),
  );
  const participatingHouseholdCount = createMemo(
    () => new Set(filteredContributions().map((item) => item.householdId)).size,
  );

  const campaignSummaries = createMemo(() =>
    summarizeByCampaign(filteredContributions()),
  );
  const householdSummaries = createMemo(() =>
    summarizeByHousehold(filteredContributions()),
  );

  const selectedCampaignParticipation = createMemo(() => {
    const selectedId = donationFilter();
    if (selectedId === "ALL") return [];
    return getCampaignParticipation(
      contributionList() ?? [],
      householdList(),
      selectedId as DonationID,
    );
  });

  const hasActiveFilters = () =>
    donationFilter() !== "ALL" ||
    householdFilter() !== "ALL" ||
    fromDate() !== "" ||
    toDate() !== "";

  const resetFilters = () => {
    setDonationFilter("ALL");
    setHouseholdFilter("ALL");
    setFromDate("");
    setToDate("");
  };

  const refreshAll = async () => {
    setError("");
    try {
      await revalidate(getContributionsQuery.key, true);
    } catch (err) {
      setError(errorMessage(err, "Lỗi làm mới danh sách đóng góp."));
    }
  };

  const handleCreate = async (event: SubmitEvent) => {
    event.preventDefault();
    if (creating()) return;
    setCreating(true);
    setError("");
    setNotice("");
    try {
      const raw = unwrap(form);
      if (!isValidDate(raw.contributionDate)) {
        throw new Error("Ngày đóng góp không hợp lệ.");
      }

      const result = await submitContribution({
        donationId: raw.donationId as DonationID,
        householdId: raw.householdId as HouseHoldID,
        amount: raw.amount,
        contributionDate: raw.contributionDate,
      });
      if (!result.ok) throw new Error(result.error);
      setNotice("Ghi nhận khoản đóng góp thành công!");
      setForm(createEmptyForm());
      setShowForm(false);
      await refreshAll();
    } catch (err) {
      setError(errorMessage(err, "Đã xảy ra lỗi khi ghi nhận khoản đóng góp."));
    } finally {
      setCreating(false);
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
                <h1 class="mt-2 text-2xl font-bold text-slate-900">
                  Theo dõi đóng góp
                </h1>
                <p class="mt-1 text-sm text-slate-500">
                  Xin chào {currentUser().name}. Ghi nhận và theo dõi các khoản đóng góp tự nguyện của hộ gia đình.
                </p>
              </div>
              <Show when={canCreate()}>
                <button
                  type="button"
                  onClick={() => setShowForm(!showForm())}
                  class={primaryBtn}
                >
                  {showForm() ? "Đóng biểu mẫu" : "+ Ghi nhận đóng góp"}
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
                <h2 class="text-lg font-semibold text-slate-900">
                  Ghi nhận khoản đóng góp mới
                </h2>
                <form
                  onSubmit={handleCreate}
                  class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2"
                >
                  <label class="text-sm font-medium text-slate-700">
                    Đợt đóng góp <span class="text-red-600">*</span>
                    <select
                      required
                      value={form.donationId}
                      onChange={(e) => setForm("donationId", e.currentTarget.value)}
                      class={inputClass}
                    >
                      <option value="">-- Chọn đợt đóng góp --</option>
                      <For each={donationList()}>
                        {(d) => <option value={d.donation_id}>{d.name}</option>}
                      </For>
                    </select>
                  </label>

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

                  <label class="text-sm font-medium text-slate-700">
                    Số tiền đóng góp (VND) <span class="text-red-600">*</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      placeholder="Ví dụ: 200000"
                      value={form.amount}
                      onInput={(e) => setForm("amount", e.currentTarget.value)}
                      class={inputClass}
                    />
                  </label>

                  <label class="text-sm font-medium text-slate-700">
                    Ngày đóng góp <span class="text-red-600">*</span>
                    <input
                      type="date"
                      required
                      value={form.contributionDate}
                      onInput={(e) => setForm("contributionDate", e.currentTarget.value)}
                      class={inputClass}
                    />
                  </label>

                  <Show when={outOfCampaignRangeWarning()}>
                    <div class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 sm:col-span-2">
                      {outOfCampaignRangeWarning()}
                    </div>
                  </Show>

                  <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={creating()}
                      class={`${primaryBtn} disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      {creating() ? "Đang lưu..." : "Lưu khoản đóng góp"}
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
                  Tổng tiền đóng góp
                </p>
                <p class="mt-2 text-2xl font-bold text-indigo-600">
                  {getFormattedCurrency(totalAmount())}
                </p>
              </div>
              <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Tổng số giao dịch
                </p>
                <p class="mt-2 text-2xl font-bold text-slate-900">
                  {filteredContributions().length}
                </p>
              </div>
              <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Số hộ đã tham gia
                </p>
                <p class="mt-2 text-2xl font-bold text-emerald-600">
                  {participatingHouseholdCount()}
                </p>
              </div>
            </section>

            <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div class="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 class="font-semibold text-slate-900">Danh sách giao dịch đóng góp</h2>
                  <p class="mt-1 text-xs text-slate-500">
                    Hiển thị {filteredContributions().length} / {contributionList()?.length ?? 0} giao dịch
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
                    class="text-sm font-medium text-indigo-600 hover:underline"
                  >
                    Làm mới
                  </button>
                </div>
              </div>

              <div class="grid grid-cols-1 gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3 sm:grid-cols-4">
                <label class="text-xs font-medium text-slate-600">
                  Đợt đóng góp
                  <select
                    aria-label="Lọc theo đợt đóng góp"
                    value={donationFilter()}
                    onChange={(e) => setDonationFilter(e.currentTarget.value)}
                    class={inputClass}
                  >
                    <option value="ALL">Tất cả các đợt</option>
                    <For each={donationList()}>
                      {(d) => <option value={d.donation_id}>{d.name}</option>}
                    </For>
                  </select>
                </label>

                <label class="text-xs font-medium text-slate-600">
                  Hộ gia đình
                  <select
                    aria-label="Lọc theo hộ gia đình"
                    value={householdFilter()}
                    onChange={(e) => setHouseholdFilter(e.currentTarget.value)}
                    class={inputClass}
                  >
                    <option value="ALL">Tất cả hộ gia đình</option>
                    <For each={householdList()}>
                      {(h) => <option value={h.id}>Phòng {h.number}</option>}
                    </For>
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
                when={contributionList()}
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
                        Chưa có giao dịch đóng góp nào được ghi nhận.
                      </p>
                    }
                  >
                    <Show
                      when={filteredContributions().length > 0}
                      fallback={
                        <div class="px-5 py-10 text-center text-sm text-slate-500">
                          <p>Không có giao dịch nào phù hợp với bộ lọc hiện tại.</p>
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
                              <th class="px-4 py-3">Đợt đóng góp</th>
                              <th class="px-4 py-3">Hộ gia đình</th>
                              <th class="px-4 py-3 text-right">Số tiền</th>
                              <th class="px-4 py-3">Ngày đóng góp</th>
                              <th class="px-4 py-3">Người ghi nhận</th>
                            </tr>
                          </thead>
                          <tbody class="divide-y divide-slate-100">
                            <For each={filteredContributions()}>
                              {(item) => (
                                <tr class="hover:bg-slate-50">
                                  <td class="px-4 py-3 font-medium text-slate-900">
                                    {item.donationName}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 font-semibold text-indigo-600">
                                    Phòng {item.householdNumber}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-900">
                                    {getFormattedCurrency(item.amount)}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                                    {getFormattedDate(item.contributionDate)}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                                    {item.recordedByName}
                                  </td>
                                </tr>
                              )}
                            </For>
                          </tbody>
                        </table>
                      </div>
                    </Show>
                  </Show>
                )}
              </Show>
            </section>

            <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div class="border-b border-slate-200 px-5 py-4">
                  <h2 class="font-semibold text-slate-900">Tổng hợp theo đợt đóng góp</h2>
                </div>
                <Show
                  when={campaignSummaries().length > 0}
                  fallback={
                    <p class="px-5 py-6 text-center text-sm text-slate-500">
                      Chưa có dữ liệu tổng hợp.
                    </p>
                  }
                >
                  <div class="overflow-x-auto">
                    <table class="min-w-full divide-y divide-slate-200 text-sm">
                      <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th class="px-4 py-3">Đợt đóng góp</th>
                          <th class="px-4 py-3 text-right">Số lượt</th>
                          <th class="px-4 py-3 text-right">Số hộ</th>
                          <th class="px-4 py-3 text-right">Tổng tiền</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100">
                        <For each={campaignSummaries()}>
                          {(row) => (
                            <tr class="hover:bg-slate-50">
                              <td class="px-4 py-3 font-medium text-slate-900">
                                {row.donationName}
                              </td>
                              <td class="px-4 py-3 text-right text-slate-600">
                                {row.transactionCount}
                              </td>
                              <td class="px-4 py-3 text-right text-slate-600">
                                {row.participatingHouseholds}
                              </td>
                              <td class="whitespace-nowrap px-4 py-3 text-right font-semibold text-indigo-600">
                                {getFormattedCurrency(row.totalAmount)}
                              </td>
                            </tr>
                          )}
                        </For>
                      </tbody>
                    </table>
                  </div>
                </Show>
              </section>

              <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div class="border-b border-slate-200 px-5 py-4">
                  <h2 class="font-semibold text-slate-900">Tổng hợp theo hộ gia đình</h2>
                </div>
                <Show
                  when={householdSummaries().length > 0}
                  fallback={
                    <p class="px-5 py-6 text-center text-sm text-slate-500">
                      Chưa có dữ liệu tổng hợp.
                    </p>
                  }
                >
                  <div class="overflow-x-auto">
                    <table class="min-w-full divide-y divide-slate-200 text-sm">
                      <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th class="px-4 py-3">Hộ gia đình</th>
                          <th class="px-4 py-3 text-right">Số lượt</th>
                          <th class="px-4 py-3 text-right">Tổng tiền</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100">
                        <For each={householdSummaries()}>
                          {(row) => (
                            <tr class="hover:bg-slate-50">
                              <td class="px-4 py-3 font-semibold text-indigo-600">
                                Phòng {row.householdNumber}
                              </td>
                              <td class="px-4 py-3 text-right text-slate-600">
                                {row.transactionCount}
                              </td>
                              <td class="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                                {getFormattedCurrency(row.totalAmount)}
                              </td>
                            </tr>
                          )}
                        </For>
                      </tbody>
                    </table>
                  </div>
                </Show>
              </section>
            </div>

            <Show when={donationFilter() !== "ALL" && selectedCampaignParticipation().length > 0}>
              <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div class="border-b border-slate-200 px-5 py-4">
                  <h2 class="font-semibold text-slate-900">
                    Tình trạng tham gia của các hộ gia đình trong đợt đã chọn
                  </h2>
                  <p class="mt-1 text-xs text-slate-500">
                    Đóng góp mang tính tự nguyện: phân loại theo hộ đã tham gia hoặc chưa có ghi nhận.
                  </p>
                </div>
                <div class="overflow-x-auto">
                  <table class="min-w-full divide-y divide-slate-200 text-sm">
                    <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th class="px-4 py-3">Hộ gia đình</th>
                        <th class="px-4 py-3 text-center">Tình trạng</th>
                        <th class="px-4 py-3 text-right">Số lượt</th>
                        <th class="px-4 py-3 text-right">Tổng đã đóng góp</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      <For each={selectedCampaignParticipation()}>
                        {(row) => (
                          <tr class="hover:bg-slate-50">
                            <td class="px-4 py-3 font-semibold text-indigo-600">
                              Phòng {row.householdNumber}
                            </td>
                            <td class="px-4 py-3 text-center">
                              <span
                                class={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  row.participated
                                    ? "bg-green-100 text-green-700"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {row.participated ? "Đã tham gia" : "Chưa có ghi nhận"}
                              </span>
                            </td>
                            <td class="px-4 py-3 text-right text-slate-600">
                              {row.transactionCount}
                            </td>
                            <td class="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-900">
                              {getFormattedCurrency(row.totalAmount)}
                            </td>
                          </tr>
                        )}
                      </For>
                    </tbody>
                  </table>
                </div>
              </section>
            </Show>
          </div>
        </main>
      )}
    </Show>
  );
}
