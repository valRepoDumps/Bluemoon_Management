import { A, createAsync, revalidate } from "@solidjs/router";
import {
  AlertCircle,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Home,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-solid";
import { createMemo, createSignal, For, Show } from "solid-js";
import { requireUserQuery } from "~/lib/auth";
import { getGeneralReportQuery } from "~/lib/reports";

const formatCurrency = (amount: number) => `${amount.toLocaleString("vi-VN")} đ`;

const formatNumber = (value: number) => value.toLocaleString("vi-VN");

const formatMonthLabel = (month: string) => {
  const [year, m] = month.split("-");
  return m && year ? `T${Number(m)}/${year.slice(2)}` : month;
};

const formatDateTime = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

export default function GeneralReportPage() {
  const user = createAsync(() => requireUserQuery());
  const reportResult = createAsync(() => getGeneralReportQuery());
  const [refreshing, setRefreshing] = createSignal(false);
  const [refreshError, setRefreshError] = createSignal("");

  const report = () => {
    const res = reportResult();
    return res?.ok ? res.data : undefined;
  };

  const loadError = () => {
    const res = reportResult();
    return res && !res.ok ? res.error : undefined;
  };

  const maxMonthlyValue = createMemo(() => {
    const points = report()?.monthlyFinancials ?? [];
    const max = points.reduce(
      (acc, p) => Math.max(acc, p.feePayments, p.contributions),
      0,
    );
    return max > 0 ? max : 1;
  });

  const hasMonthlyActivity = createMemo(() =>
    (report()?.monthlyFinancials ?? []).some(
      (p) => p.feePayments > 0 || p.contributions > 0,
    ),
  );

  const totalStatusFees = createMemo(() => {
    const f = report()?.fees;
    if (!f) return 0;
    return f.paidFees + f.partialFees + f.unpaidFees + f.overdueFees;
  });

  const feePercent = (count: number) => {
    const total = totalStatusFees();
    if (total <= 0) return 0;
    return Math.round((count / total) * 100);
  };

  const refreshReport = async () => {
    if (refreshing()) return;
    setRefreshing(true);
    setRefreshError("");
    try {
      await revalidate(getGeneralReportQuery.key, true);
    } catch (err) {
      setRefreshError(
        err instanceof Error
          ? err.message
          : "Không thể làm mới báo cáo. Vui lòng thử lại.",
      );
    } finally {
      setRefreshing(false);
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
      {() => (
        <main class="min-h-screen bg-slate-50 p-4 sm:p-6">
          <div class="mx-auto max-w-6xl space-y-6">
            {/* SECTION 1: HEADER */}
            <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <A
                  href="/dashboard"
                  class="text-sm font-medium text-indigo-600 hover:underline"
                >
                  ← Quay lại Dashboard
                </A>
                <h1 class="mt-2 flex items-center gap-2 text-2xl font-bold text-slate-900">
                  <BarChart3 class="h-6 w-6 text-indigo-600" />
                  Báo cáo tổng quát
                </h1>
                <p class="mt-1 text-sm text-slate-500">
                  Tổng hợp tình hình hộ gia đình, cư dân, thu phí và đóng góp tự nguyện của chung cư Bluemoon.
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-3">
                <Show when={report()}>
                  {(data) => (
                    <span class="text-xs text-slate-500">
                      Cập nhật lúc: {formatDateTime(data().generatedAt)}
                    </span>
                  )}
                </Show>
                <button
                  type="button"
                  onClick={refreshReport}
                  disabled={refreshing()}
                  class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw class={`h-4 w-4 ${refreshing() ? "animate-spin" : ""}`} />
                  {refreshing() ? "Đang tải..." : "Làm mới"}
                </button>
              </div>
            </header>

            <Show when={refreshError()}>
              <div
                role="alert"
                class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {refreshError()}
              </div>
            </Show>

            <Show
              when={report()}
              fallback={
                <section class="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
                  <Show
                    when={loadError()}
                    fallback={
                      <p class="text-sm text-slate-500">Đang tổng hợp dữ liệu báo cáo...</p>
                    }
                  >
                    {(message) => (
                      <div role="alert" class="space-y-3">
                        <p class="text-sm font-medium text-red-700">{message()}</p>
                        <button
                          type="button"
                          onClick={refreshReport}
                          class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                        >
                          Thử lại
                        </button>
                      </div>
                    )}
                  </Show>
                </section>
              }
            >
              {(data) => (
                <>
                  {/* SECTION 2: HOUSEHOLD AND RESIDENT OVERVIEW */}
                  <section class="space-y-3">
                    <div class="flex items-center gap-2">
                      <Building2 class="h-5 w-5 text-indigo-600" />
                      <h2 class="text-lg font-semibold text-slate-900">
                        Tổng quan hộ gia đình và cư dân
                      </h2>
                    </div>
                    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div class="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
                          <span>Tổng hộ gia đình</span>
                          <Home class="h-4 w-4 text-slate-400" />
                        </div>
                        <p class="mt-2 text-2xl font-bold text-slate-900">
                          {formatNumber(data().households.totalHouseholds)}
                        </p>
                      </div>

                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Hộ đang hoạt động
                        </p>
                        <p class="mt-2 text-2xl font-bold text-emerald-600">
                          {formatNumber(data().households.activeHouseholds)}
                        </p>
                      </div>

                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Căn hộ trống
                        </p>
                        <p class="mt-2 text-2xl font-bold text-slate-600">
                          {formatNumber(data().households.vacantHouseholds)}
                        </p>
                      </div>

                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <div class="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
                          <span>Tổng số cư dân</span>
                          <Users class="h-4 w-4 text-slate-400" />
                        </div>
                        <p class="mt-2 text-2xl font-bold text-indigo-600">
                          {formatNumber(data().households.totalResidents)}
                        </p>
                      </div>

                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Trung bình cư dân/hộ
                        </p>
                        <p class="mt-2 text-2xl font-bold text-slate-900">
                          {data().households.averageResidentsPerHousehold.toLocaleString("vi-VN", {
                            minimumFractionDigits: 0,
                            maximumFractionDigits: 2,
                          })}
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* SECTION 3: FEE OVERVIEW */}
                  <section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
                    <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div class="flex items-center gap-2">
                        <Wallet class="h-5 w-5 text-indigo-600" />
                        <h2 class="text-lg font-semibold text-slate-900">
                          Tổng quan thu phí
                        </h2>
                      </div>
                      <span class="text-sm text-slate-500">
                        Tổng số khoản phí:{" "}
                        <strong class="text-slate-900">
                          {formatNumber(data().fees.totalFees)}
                        </strong>
                      </span>
                    </div>

                    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div class="rounded-lg border border-slate-200 bg-slate-50 p-4">
                        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Tổng phải thu
                        </p>
                        <p class="mt-1.5 text-xl font-bold text-slate-900">
                          {formatCurrency(data().fees.totalAmountDue)}
                        </p>
                      </div>
                      <div class="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
                        <p class="text-xs font-medium uppercase tracking-wide text-emerald-700">
                          Đã thu
                        </p>
                        <p class="mt-1.5 text-xl font-bold text-emerald-700">
                          {formatCurrency(data().fees.totalPaidAmount)}
                        </p>
                      </div>
                      <div class="rounded-lg border border-rose-200 bg-rose-50/70 p-4">
                        <p class="text-xs font-medium uppercase tracking-wide text-rose-700">
                          Còn phải thu
                        </p>
                        <p class="mt-1.5 text-xl font-bold text-rose-700">
                          {formatCurrency(data().fees.outstandingAmount)}
                        </p>
                      </div>
                      <div class="rounded-lg border border-indigo-200 bg-indigo-50/70 p-4">
                        <p class="text-xs font-medium uppercase tracking-wide text-indigo-700">
                          Tỷ lệ thu phí
                        </p>
                        <p class="mt-1.5 text-xl font-bold text-indigo-700">
                          {data().fees.collectionRate.toLocaleString("vi-VN")}%
                        </p>
                      </div>
                    </div>

                    {/* Collection progress bar */}
                    <div class="space-y-1.5">
                      <div class="flex items-center justify-between text-xs font-medium text-slate-600">
                        <span>Tiến độ thu phí tổng thể</span>
                        <span>{data().fees.collectionRate.toLocaleString("vi-VN")}%</span>
                      </div>
                      <div class="h-3 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          class="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${Math.min(100, Math.max(0, data().fees.collectionRate))}%` }}
                        />
                      </div>
                    </div>

                    {/* Status breakdown */}
                    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div class="rounded-lg border border-slate-200 p-3.5">
                        <div class="flex items-center justify-between">
                          <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 class="h-4 w-4" />
                            Đã đóng (PAID)
                          </span>
                          <span class="text-sm font-bold text-slate-900">
                            {formatNumber(data().fees.paidFees)}
                          </span>
                        </div>
                        <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            class="h-full rounded-full bg-emerald-500"
                            style={{ width: `${feePercent(data().fees.paidFees)}%` }}
                          />
                        </div>
                      </div>

                      <div class="rounded-lg border border-slate-200 p-3.5">
                        <div class="flex items-center justify-between">
                          <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <Clock class="h-4 w-4" />
                            Đóng một phần (PARTIAL)
                          </span>
                          <span class="text-sm font-bold text-slate-900">
                            {formatNumber(data().fees.partialFees)}
                          </span>
                        </div>
                        <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            class="h-full rounded-full bg-amber-500"
                            style={{ width: `${feePercent(data().fees.partialFees)}%` }}
                          />
                        </div>
                      </div>

                      <div class="rounded-lg border border-slate-200 p-3.5">
                        <div class="flex items-center justify-between">
                          <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                            <Wallet class="h-4 w-4" />
                            Chưa đóng (UNPAID)
                          </span>
                          <span class="text-sm font-bold text-slate-900">
                            {formatNumber(data().fees.unpaidFees)}
                          </span>
                        </div>
                        <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            class="h-full rounded-full bg-slate-500"
                            style={{ width: `${feePercent(data().fees.unpaidFees)}%` }}
                          />
                        </div>
                      </div>

                      <div class="rounded-lg border border-slate-200 p-3.5">
                        <div class="flex items-center justify-between">
                          <span class="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                            <AlertCircle class="h-4 w-4" />
                            Quá hạn (OVERDUE)
                          </span>
                          <span class="text-sm font-bold text-slate-900">
                            {formatNumber(data().fees.overdueFees)}
                          </span>
                        </div>
                        <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            class="h-full rounded-full bg-rose-500"
                            style={{ width: `${feePercent(data().fees.overdueFees)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* SECTION 4: CONTRIBUTION OVERVIEW */}
                  <section class="space-y-3">
                    <div class="flex items-center gap-2">
                      <HeartHandshake class="h-5 w-5 text-indigo-600" />
                      <h2 class="text-lg font-semibold text-slate-900">
                        Tổng quan đóng góp tự nguyện
                      </h2>
                    </div>
                    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Tổng đợt đóng góp
                        </p>
                        <p class="mt-2 text-2xl font-bold text-slate-900">
                          {formatNumber(data().contributions.totalCampaigns)}
                        </p>
                      </div>

                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Đợt đang mở
                        </p>
                        <p class="mt-2 text-2xl font-bold text-emerald-600">
                          {formatNumber(data().contributions.activeCampaigns)}
                        </p>
                      </div>

                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Số giao dịch
                        </p>
                        <p class="mt-2 text-2xl font-bold text-slate-900">
                          {formatNumber(data().contributions.totalTransactions)}
                        </p>
                      </div>

                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Số hộ tham gia
                        </p>
                        <p class="mt-2 text-2xl font-bold text-indigo-600">
                          {formatNumber(data().contributions.contributingHouseholds)}
                        </p>
                      </div>

                      <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p class="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Tổng tiền đã nhận
                        </p>
                        <p class="mt-2 text-xl font-bold text-emerald-700">
                          {formatCurrency(data().contributions.totalAmount)}
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* SECTION 5: FINANCIAL CHART (LATEST 6 MONTHS) */}
                  <section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 class="text-lg font-semibold text-slate-900">
                          Biểu đồ thu phí và đóng góp 6 tháng gần nhất
                        </h2>
                        <p class="mt-0.5 text-xs text-slate-500">
                          So sánh tổng tiền thanh toán phí và tiền đóng góp tự nguyện theo từng tháng.
                        </p>
                      </div>
                      <div class="flex items-center gap-4 text-xs font-medium text-slate-600">
                        <span class="inline-flex items-center gap-1.5">
                          <span class="h-3 w-3 rounded-sm bg-indigo-600" />
                          Thanh toán phí
                        </span>
                        <span class="inline-flex items-center gap-1.5">
                          <span class="h-3 w-3 rounded-sm bg-emerald-500" />
                          Đóng góp
                        </span>
                      </div>
                    </div>

                    <Show
                      when={hasMonthlyActivity()}
                      fallback={
                        <div class="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                          Chưa có giao dịch thu phí hoặc đóng góp nào trong 6 tháng gần đây.
                        </div>
                      }
                    >
                      <div class="overflow-x-auto pb-2">
                        <div class="grid min-w-[480px] grid-cols-6 gap-3 pt-4">
                          <For each={data().monthlyFinancials}>
                            {(point) => {
                              const feeHeight = Math.round(
                                (point.feePayments / maxMonthlyValue()) * 100,
                              );
                              const contribHeight = Math.round(
                                (point.contributions / maxMonthlyValue()) * 100,
                              );
                              return (
                                <div class="flex flex-col items-center gap-2">
                                  <div class="flex h-44 w-full items-end justify-center gap-1.5 rounded-lg border border-slate-100 bg-slate-50 px-2 pt-3">
                                    <div
                                      class="w-5 rounded-t bg-indigo-600 transition-all sm:w-6"
                                      style={{
                                        height: `${point.feePayments > 0 ? Math.max(4, feeHeight) : 0}%`,
                                      }}
                                      title={`Thanh toán phí: ${formatCurrency(point.feePayments)}`}
                                    />
                                    <div
                                      class="w-5 rounded-t bg-emerald-500 transition-all sm:w-6"
                                      style={{
                                        height: `${point.contributions > 0 ? Math.max(4, contribHeight) : 0}%`,
                                      }}
                                      title={`Đóng góp: ${formatCurrency(point.contributions)}`}
                                    />
                                  </div>
                                  <div class="text-center">
                                    <p class="text-xs font-semibold text-slate-700">
                                      {formatMonthLabel(point.month)}
                                    </p>
                                    <p class="text-[11px] text-indigo-600">
                                      {formatCurrency(point.feePayments)}
                                    </p>
                                    <p class="text-[11px] text-emerald-600">
                                      {formatCurrency(point.contributions)}
                                    </p>
                                  </div>
                                </div>
                              );
                            }}
                          </For>
                        </div>
                      </div>
                    </Show>

                    {/* Compact monthly table */}
                    <div class="overflow-x-auto border-t border-slate-200 pt-4">
                      <table class="min-w-full divide-y divide-slate-200 text-sm">
                        <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                          <tr>
                            <th class="px-4 py-2.5">Tháng</th>
                            <th class="px-4 py-2.5 text-right">Thanh toán phí</th>
                            <th class="px-4 py-2.5 text-right">Đóng góp</th>
                            <th class="px-4 py-2.5 text-right">Tổng cộng</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                          <For each={data().monthlyFinancials}>
                            {(point) => (
                              <tr class="hover:bg-slate-50">
                                <td class="px-4 py-2.5 font-medium text-slate-900">
                                  {formatMonthLabel(point.month)}
                                </td>
                                <td class="px-4 py-2.5 text-right text-indigo-700">
                                  {formatCurrency(point.feePayments)}
                                </td>
                                <td class="px-4 py-2.5 text-right text-emerald-700">
                                  {formatCurrency(point.contributions)}
                                </td>
                                <td class="px-4 py-2.5 text-right font-semibold text-slate-900">
                                  {formatCurrency(point.feePayments + point.contributions)}
                                </td>
                              </tr>
                            )}
                          </For>
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </Show>
          </div>
        </main>
      )}
    </Show>
  );
}
