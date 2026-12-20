import { A, createAsync, useNavigate } from "@solidjs/router";
import { createResource, createSignal, For, Show } from "solid-js";
import { logoutRequest, requireUserQuery } from "~/lib/auth";
import { getDashboardSummaryQuery } from "~/lib/dashboard";
import { getHouseholdsQuery } from "~/lib/households";
import { HouseHoldID } from "~/types/Ids";

// Returns true if the user role may expand/view detailed records (UI only; enforce on the server too)
const checkPermission = (role: string, _action: string): boolean =>
  role === "ADMIN" || role === "MANAGER" || role === "STAFF";

const formatCurrency = (amount: number) => `${amount.toLocaleString("vi-VN")} đ`;
const formatDate = (value: string | Date | null) => {
  if (!value) return "Không thời hạn";
  const [y, m, d] = String(value).slice(0, 10).split("-");
  return d ? `${d}/${m}/${y}` : String(value);
};
const now = new Date();
const monthLabel = `Tháng ${now.getMonth() + 1}/${now.getFullYear()}`;

export default function DashboardPage() {
  const navigate = useNavigate();
  const user = createAsync(() => requireUserQuery());
  const summary = createAsync(() => getDashboardSummaryQuery());

  const data = () => {
    const r = summary();
    return r?.ok ? r.data : undefined;
  };
  const summaryMessage = () => {
    const r = summary();
    if (!r) return "Đang tải dữ liệu...";
    return r.ok ? "" : r.error;
  };
  const rate = () => {
    const s = data()?.monthStats;
    return s && s.totalDue > 0 ? Math.round((s.totalPaid / s.totalDue) * 1000) / 10 : 0;
  };
  const feeBadge = (fee: { overdue: boolean; paidAmount: number }) =>
    fee.overdue
      ? { text: "Quá hạn", cls: "bg-red-100 text-red-700" }
      : fee.paidAmount > 0
        ? { text: "Một phần", cls: "bg-amber-100 text-amber-700" }
        : { text: "Chưa đóng", cls: "bg-slate-100 text-slate-700" };

  const [expandedApartmentId, setExpandedApartmentId] = createSignal<HouseHoldID | null>(null);
  const [permissionError, setPermissionError] = createSignal<string | null>(null);
  const [loggingOut, setLoggingOut] = createSignal(false);

  const toggleApartmentExpand = (role: string, id: HouseHoldID) => {
    if (!checkPermission(role, "expand_apartment_details")) {
      setPermissionError("Bạn không có quyền mở rộng thông tin chi tiết hộ gia đình này.");
      setTimeout(() => setPermissionError(null), 3500);
      return;
    }
    setPermissionError(null);
    setExpandedApartmentId(expandedApartmentId() === id ? null : id);
  };

  const handleLogout = async () => {
    if (loggingOut()) return;
    setLoggingOut(true);
    await logoutRequest();
    navigate("/login", { replace: true });
  };

  const [household] = createResource(async () => {
    const result = await getHouseholdsQuery();
    if (result.ok) return result.data;
    throw new Error("Failed to get household");
  });

  return (
    <Show
      when={user()}
      fallback={
        <div class="min-h-screen bg-gray-50 flex items-center justify-center text-sm text-gray-500">
          Đang kiểm tra phiên đăng nhập...
        </div>
      }
    >
      {(currentUser) => (
        <div class="min-h-screen bg-gray-50 p-6 space-y-8">
          {/* HEADER */}
          <div class="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-white p-6 rounded-lg shadow-sm border border-gray-100">
            <div>
              <h1 class="text-2xl font-bold text-gray-800">Hệ Thống Quản Lý Chung Cư BlueMoon</h1>
              <p class="text-sm text-gray-500 mt-1">
                Xin chào, <span class="font-semibold text-indigo-600">{currentUser().name}</span> |
                Vai trò:{" "}
                <span class="inline-block bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded text-xs font-medium">
                  {currentUser().role}
                </span>
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <span class="text-xs bg-green-100 text-green-800 px-3 py-1 rounded-full font-medium">
                Hệ thống đang hoạt động (R1 MVP)
              </span>
              <A
                href="/change-password"
                class="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-600 transition"
              >
                Đổi mật khẩu
              </A>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut()}
                class="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-600 disabled:cursor-not-allowed disabled:opacity-60 transition"
              >
                {loggingOut() ? "Đang đăng xuất..." : "Đăng xuất"}
              </button>
            </div>
          </div>

          <Show when={permissionError()}>
            <div class="bg-red-50 border-l-4 border-red-400 p-4 rounded text-sm text-red-700 shadow-sm">
              {permissionError()}
            </div>
          </Show>

          {/* SECTION 1: HOUSEHOLDS */}
          <div class="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <h2 class="text-lg font-bold text-gray-800 mb-4 flex items-center justify-between">
              <span>Danh Sách Hộ Gia Đình & Cư Dân (Click để mở rộng)</span>
              <span class="text-xs font-normal text-gray-500">
                Kiểm tra quyền: {currentUser().role}
              </span>
            </h2>
            <div class="overflow-x-auto">
              <table class="min-w-full divide-y divide-gray-200">
                <thead class="bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase">
                  <tr>
                    <th class="px-4 py-3">Căn hộ</th>
                    <th class="px-4 py-3">Chủ hộ</th>
                    <th class="px-4 py-3">Số điện thoại</th>
                    <th class="px-4 py-3 text-center">Thành viên</th>
                    <th class="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-200 text-sm">
                  <For each={household()}>
                    {(item) => (
                      <>
                        <tr
                          class="hover:bg-gray-50 transition cursor-pointer"
                          onClick={() => toggleApartmentExpand(currentUser().role, item.id)}
                        >
                          <td class="px-4 py-3 font-semibold text-gray-900">Phòng {item.number}</td>
                          <td class="px-4 py-3 text-gray-700">{item.head?.name}</td>
                          <td class="px-4 py-3 text-gray-500">{item.head?.phoneNumber}</td>
                          <td class="px-4 py-3 text-center">
                            <span class="bg-gray-100 text-gray-800 px-2 py-0.5 rounded-full text-xs">
                              {item.residents.length} cư dân
                            </span>
                          </td>
                          <td class="px-4 py-3 text-right">
                            <button
                              type="button"
                              class="text-xs text-indigo-600 hover:underline font-medium"
                            >
                              {expandedApartmentId() === item.id ? "Thu gọn ▲" : "Chi tiết ▼"}
                            </button>
                          </td>
                        </tr>
                        <Show when={expandedApartmentId() === item.id}>
                          <tr class="bg-indigo-50/50">
                            <td colspan="5" class="px-6 py-4">
                              <div class="text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wide">
                                Chi tiết thành viên sinh sống trong căn hộ:
                              </div>
                              <ul class="list-disc list-inside space-y-1 text-sm text-gray-700">
                                <For each={item.residents}>{(r) => <li>{r.name}</li>}</For>
                              </ul>
                            </td>
                          </tr>
                        </Show>
                      </>
                    )}
                  </For>
                </tbody>
              </table>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* SECTION 2: OUTSTANDING FEES */}
            <div class="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
              <h2 class="text-lg font-bold text-gray-800 mb-4">Khoản Phí Chưa Đóng / Quá Hạn</h2>
              <Show
                when={data()}
                fallback={<p class="text-sm text-gray-500">{summaryMessage()}</p>}
              >
                {(d) => (
                  <Show
                    when={d().outstandingFees.length > 0}
                    fallback={<p class="text-sm text-gray-500">Không có khoản phí nào còn nợ.</p>}
                  >
                    <div class="space-y-3">
                      <For each={d().outstandingFees}>
                        {(fee) => {
                          const badge = feeBadge(fee);
                          return (
                            <A
                              href={`/dashboard/fees/${fee.id}`}
                              class="flex items-center justify-between p-3 bg-gray-50 rounded border border-gray-100 hover:bg-gray-100 transition"
                            >
                              <div>
                                <p class="text-sm font-semibold text-gray-800">
                                  Phòng {fee.householdNumber} - {fee.feeName}
                                </p>
                                <p class="text-xs text-gray-500">Hạn: {formatDate(fee.dueDate)}</p>
                              </div>
                              <div class="text-right">
                                <span class="block text-sm font-bold text-red-600">
                                  {formatCurrency(fee.amountDue - fee.paidAmount)}
                                </span>
                                <span
                                  class={`inline-block text-[10px] px-2 py-0.5 rounded font-medium mt-1 ${badge.cls}`}
                                >
                                  {badge.text}
                                </span>
                              </div>
                            </A>
                          );
                        }}
                      </For>
                    </div>
                  </Show>
                )}
              </Show>
            </div>

            {/* SECTION 3: OPEN DONATIONS */}
            <div class="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
              <h2 class="text-lg font-bold text-gray-800 mb-4">Đợt Đóng Góp Đang Mở</h2>
              <Show
                when={data()}
                fallback={<p class="text-sm text-gray-500">{summaryMessage()}</p>}
              >
                {(d) => (
                  <Show
                    when={d().openDonations.length > 0}
                    fallback={<p class="text-sm text-gray-500">Hiện không có đợt đóng góp nào.</p>}
                  >
                    <div class="space-y-3">
                      <For each={d().openDonations}>
                        {(donation) => (
                          <div class="p-3 bg-gray-50 rounded border border-gray-100">
                            <div class="flex justify-between items-start">
                              <p class="text-sm font-semibold text-gray-800">{donation.name}</p>
                              <span class="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-medium">
                                Đang thu
                              </span>
                            </div>
                            <div class="mt-3 flex justify-between items-center text-xs text-gray-600 border-t pt-2 border-gray-200">
                              <span>Hạn: {formatDate(donation.endDate)}</span>
                              <span class="font-bold text-indigo-600">
                                Đã thu: {formatCurrency(donation.collected)}
                              </span>
                            </div>
                          </div>
                        )}
                      </For>
                    </div>
                  </Show>
                )}
              </Show>
            </div>
          </div>

          {/* SECTION 4: STATISTICS */}
          <div class="bg-white rounded-lg shadow-sm border border-gray-100 p-6">
            <h2 class="text-lg font-bold text-gray-800 mb-4">
              Báo Cáo & Thống Kê Thu Phí ({monthLabel})
            </h2>
            <Show when={data()} fallback={<p class="text-sm text-gray-500">{summaryMessage()}</p>}>
              {(d) => (
                <>
                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                    <div class="bg-indigo-50 p-4 rounded-lg border border-indigo-100">
                      <span class="text-xs text-indigo-600 font-medium uppercase">
                        Tổng phải thu
                      </span>
                      <p class="text-xl font-bold text-indigo-900 mt-1">
                        {formatCurrency(d().monthStats.totalDue)}
                      </p>
                    </div>
                    <div class="bg-green-50 p-4 rounded-lg border border-green-100">
                      <span class="text-xs text-green-600 font-medium uppercase">
                        Đã thu thực tế
                      </span>
                      <p class="text-xl font-bold text-green-900 mt-1">
                        {formatCurrency(d().monthStats.totalPaid)}
                      </p>
                    </div>
                    <div class="bg-amber-50 p-4 rounded-lg border border-amber-100">
                      <span class="text-xs text-amber-600 font-medium uppercase">Tỷ lệ thu</span>
                      <p class="text-xl font-bold text-amber-900 mt-1">{rate()}%</p>
                    </div>
                  </div>
                  <div class="space-y-2">
                    <div class="flex justify-between text-xs text-gray-600 font-medium">
                      <span>Tiến độ hoàn thành thu phí kỳ này</span>
                      <span>{rate()}%</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-3">
                      <div
                        class="bg-indigo-600 h-3 rounded-full"
                        style={{ width: `${Math.min(rate(), 100)}%` }}
                      />
                    </div>
                  </div>
                </>
              )}
            </Show>
          </div>
        </div>
      )}
    </Show>
  );
}
