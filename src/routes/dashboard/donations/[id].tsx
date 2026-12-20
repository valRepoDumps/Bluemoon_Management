import { A, createAsync, revalidate, useAction, useParams } from "@solidjs/router";
import { createMemo, createSignal, For, Show } from "solid-js";
import { createStore, unwrap } from "solid-js/store";
import { requireUserQuery } from "~/lib/auth";
import {
  filterContributions,
  getCampaignParticipation,
} from "~/lib/contribution-filters";
import { createContributionAction, getContributionsQuery } from "~/lib/contributions";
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

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const cardClass = "rounded-xl border border-slate-200 bg-white shadow-sm";
const baseQR = "https://img.vietqr.io/image/MB-1111111111-compact2.svg";

const createEmptyForm = () => ({
  householdId: "",
  amount: "",
  contributionDate: getToday(),
});

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

export default function DonationDetailPage() {
  const params = useParams();
  const user = createAsync(() => requireUserQuery());
  const donations = createAsync(() => getDonationsQuery());
  const contributions = createAsync(() => getContributionsQuery());
  const households = createAsync(() => getHouseholdsQuery());
  const submitContribution = useAction(createContributionAction);

  const [form, setForm] = createStore(createEmptyForm());
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");
  const [householdFilter, setHouseholdFilter] = createSignal("ALL");

  const donation = () => {
    const res = donations();
    return res?.ok ? res.data.find((d) => String(d.donation_id) === params.id) : undefined;
  };
  const donationMessage = () => {
    const res = donations();
    if (!res) return "Đang tải dữ liệu...";
    return res.ok ? "Không tìm thấy đợt đóng góp." : res.error;
  };
  const householdList = () => {
    const res = households();
    return res?.ok ? res.data : [];
  };
  const allContributions = () => {
    const res = contributions();
    return res?.ok ? res.data : [];
  };
  const historyMessage = () => {
    const res = contributions();
    if (!res) return "Đang tải lịch sử...";
    return res.ok ? "Chưa có khoản đóng góp nào trong đợt này." : res.error;
  };

  const canCreate = () => {
    const role = user()?.role;
    return role === UserRole.ADMIN || role === UserRole.MANAGER || role === UserRole.STAFF;
  };

  // Contributions of this campaign only.
  const campaignContributions = createMemo(() =>
    filterContributions(allContributions(), {
      donationId: params.id!,
      householdId: householdFilter(),
      fromDate: "",
      toDate: "",
    }),
  );
  const totalAmount = createMemo(() =>
    campaignContributions().reduce((sum, c) => sum + c.amount, 0),
  );
  const householdCount = createMemo(
    () => new Set(campaignContributions().map((c) => c.householdId)).size,
  );
  const participation = createMemo(() =>
    getCampaignParticipation(allContributions(), householdList(), params.id as DonationID),
  );

  const selectedHousehold = createMemo(() =>
    householdList().find((h) => String(h.id) === form.householdId),
  );

  const outOfRangeWarning = createMemo(() => {
    const campaign = donation();
    const date = form.contributionDate;
    if (!campaign || !isValidDate(date)) return "";
    const start = fromISODateTimeToDate(campaign.start_date);
    const end =
      campaign.end_date && isValidDateTime(campaign.end_date)
        ? fromISODateTimeToDate(campaign.end_date)
        : "";
    if (date < start || (end && date > end)) {
      return `Lưu ý: Ngày đóng góp nằm ngoài thời hạn đợt (${getFormattedDate(start)} – ${getFormattedDate(end, "Không thời hạn")}). Hệ thống vẫn cho phép ghi nhận để hỗ trợ nhập bù dữ liệu.`;
    }
    return "";
  });

  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    if (saving() || !donation()) return;
    setError("");
    setNotice("");
    const raw = unwrap(form);
    if (!isValidDate(raw.contributionDate)) {
      setError("Ngày đóng góp không hợp lệ.");
      return;
    }
    const amount = Number(raw.amount);
    if (!(Number.isInteger(amount) && amount > 0)) {
      setError("Số tiền phải là số nguyên lớn hơn 0.");
      return;
    }
    setSaving(true);
    try {
      const result = await submitContribution({
        donationId: params.id as DonationID,
        householdId: raw.householdId as HouseHoldID,
        amount: raw.amount,
        contributionDate: raw.contributionDate,
      });
      if (!result.ok) throw new Error(result.error);
      setNotice("Ghi nhận khoản đóng góp thành công!");
      setForm(createEmptyForm());
      await revalidate(getContributionsQuery.key, true);
    } catch (err) {
      setError(errorMessage(err, "Đã xảy ra lỗi khi ghi nhận khoản đóng góp."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Show
      when={user()}
      fallback={
        <p class="p-10 text-center text-sm text-slate-500">Đang kiểm tra phiên đăng nhập...</p>
      }
    >
      <main class="min-h-screen bg-slate-50 p-4 sm:p-6">
        <div class="mx-auto max-w-6xl space-y-6">
          <div>
            <A href="/dashboard/donations" class="text-sm text-indigo-600 hover:underline">
              ← Quay lại danh sách đợt đóng góp
            </A>
            <h1 class="mt-2 text-2xl font-bold text-slate-900">Chi tiết đợt đóng góp</h1>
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

          <Show when={donation()} fallback={<p class="text-sm text-slate-500">{donationMessage()}</p>}>
            {(d) => (
              <>
                <section class={`${cardClass} p-5`}>
                  <h2 class="text-lg font-semibold text-slate-900">{d().name}</h2>
                  <p class="mt-1 text-sm text-slate-500">
                    {getFormattedDate(d().start_date, "Không thời hạn")} –{" "}
                    {getFormattedDate(d().end_date, "Không thời hạn")}. Đóng góp mang tính tự nguyện.
                  </p>
                  <dl class="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                    <div>
                      <dt class="text-slate-500">Tổng đã góp</dt>
                      <dd class="text-xl font-bold text-indigo-600">
                        {getFormattedCurrency(totalAmount())}
                      </dd>
                    </div>
                    <div>
                      <dt class="text-slate-500">Số giao dịch</dt>
                      <dd class="text-xl font-bold text-slate-900">
                        {campaignContributions().length}
                      </dd>
                    </div>
                    <div>
                      <dt class="text-slate-500">Số hộ đã tham gia</dt>
                      <dd class="text-xl font-bold text-emerald-600">{householdCount()}</dd>
                    </div>
                  </dl>
                </section>

                <Show when={canCreate()}>
                  <ContributionQR
                    donationName={d().name}
                    donationId={String(d().donation_id)}
                    household={selectedHousehold()?.number}
                    typed={form.amount}
                  />

                  <form
                    onSubmit={save}
                    class={`${cardClass} grid grid-cols-1 gap-4 p-5 sm:grid-cols-2`}
                  >
                    <h2 class="text-lg font-semibold text-slate-900 sm:col-span-2">
                      Ghi nhận đóng góp
                    </h2>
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
                    <Show when={outOfRangeWarning()}>
                      <div class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 sm:col-span-2">
                        {outOfRangeWarning()}
                      </div>
                    </Show>
                    <div class="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={saving()}
                        class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {saving() ? "Đang lưu..." : "Ghi nhận đóng góp"}
                      </button>
                    </div>
                  </form>
                </Show>

                <section class={`${cardClass} overflow-hidden`}>
                  <div class="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <h2 class="font-semibold text-slate-900">Lịch sử đóng góp</h2>
                    <label class="text-xs font-medium text-slate-600">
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
                  </div>
                  <Show
                    when={campaignContributions().length > 0}
                    fallback={
                      <p class="px-5 py-10 text-center text-sm text-slate-500">
                        {historyMessage()}
                      </p>
                    }
                  >
                    <div class="overflow-x-auto">
                      <table class="min-w-full divide-y divide-slate-200 text-sm">
                        <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                          <tr>
                            <th class="px-4 py-3">Hộ gia đình</th>
                            <th class="px-4 py-3 text-right">Số tiền</th>
                            <th class="px-4 py-3">Ngày đóng góp</th>
                            <th class="px-4 py-3">Người ghi nhận</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                          <For each={campaignContributions()}>
                            {(item) => (
                              <tr class="hover:bg-slate-50">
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
                </section>

                <Show when={participation().length > 0}>
                  <section class={`${cardClass} overflow-hidden`}>
                    <div class="border-b border-slate-200 px-5 py-4">
                      <h2 class="font-semibold text-slate-900">Tình trạng tham gia của các hộ</h2>
                      <p class="mt-1 text-xs text-slate-500">
                        Đóng góp mang tính tự nguyện: phân loại theo hộ đã tham gia hoặc chưa có
                        ghi nhận.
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
                          <For each={participation()}>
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
              </>
            )}
          </Show>
        </div>
      </main>
    </Show>
  );
}

function ContributionQR(props: {
  donationName: string;
  donationId: string;
  household?: string;
  typed: string;
}) {
  // Contributions are voluntary: no fixed amount. Use the typed amount if valid, else let the payer enter it.
  const amount = () => {
    const n = Number(props.typed);
    return Number.isInteger(n) && n > 0 ? n : undefined;
  };
  const info = () =>
    `P${props.household ?? "?"} DONG GOP ${props.donationId.slice(0, 8)}`.toUpperCase();
  const src = () => {
    const q = new URLSearchParams({ addInfo: info(), accountName: "BLUEMOON" });
    if (amount()) q.set("amount", String(amount()));
    return `${baseQR}?${q}`;
  };

  return (
    <section class="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-start">
      <Show
        when={props.household}
        fallback={
          <div class="flex h-64 w-64 max-w-full items-center justify-center rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
            Chọn hộ gia đình trong biểu mẫu bên dưới để tạo mã QR.
          </div>
        }
      >
        <img src={src()} alt="Mã VietQR chuyển khoản" class="w-64 max-w-full" />
      </Show>
      <div class="text-md text-slate-600">
        <h2 class="text-lg font-semibold text-slate-900">Chuyển khoản qua VietQR</h2>
        <p class="mt-2">
          Đợt: <strong class="text-slate-900">{props.donationName}</strong>
        </p>
        <p class="mt-1">
          Số tiền:{" "}
          <strong class="text-slate-900">
            {amount() ? `${amount()!.toLocaleString("vi-VN")} đ` : "Tự nhập khi chuyển khoản"}
          </strong>
        </p>
        <p class="mt-1">
          Nội dung: <strong class="text-slate-900">{info()}</strong>
        </p>
        <p class="mt-3">Sau khi nhận được tiền, hãy ghi nhận khoản đóng góp vào biểu mẫu.</p>
      </div>
    </section>
  );
}