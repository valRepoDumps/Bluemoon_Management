import { A, createAsync, revalidate, useAction } from "@solidjs/router";
import { createSignal, For, Show } from "solid-js";
import { createStore, unwrap } from "solid-js/store";
import { requireUserQuery } from "~/lib/auth";
import {
  createDonationAction,
  deleteDonationAction,
  getDonationsQuery,
} from "~/lib/donations";
import type { Donation } from "~/types/Payments";
import { UserRole } from "~/types/User";
import { getFormattedDate } from "~/utils/time";
const emptyForm = { name: "", startDate: "", endDate: "" };
type FormKey = keyof typeof emptyForm;

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const primaryBtn =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700";

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

// const getFormattedDate = (value?: string) => {
//   if (!value) return "Không thời hạn";
//   const [year, month, day] = value.slice(0, 10).split("-");
//   return day ? `${day}/${month}/${year}` : value;
// };

export default function DonationManagementPage() {
  const user = createAsync(() => requireUserQuery());
  const donations = createAsync(() => getDonationsQuery());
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
  const canCreate = () => {
    const role = user()?.role;
    return role === UserRole.ADMIN || role === UserRole.MANAGER || role === UserRole.STAFF;
  };

  const refreshDonations = async () => {
    if (refreshing()) return;
    setRefreshing(true);
    setError("");
    try {
      await revalidate(getDonationsQuery.key, true);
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
      await refreshDonations();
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
      await refreshDonations();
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
                <h1 class="mt-2 text-2xl font-bold text-slate-900">
                  Quản lý đợt đóng góp
                </h1>
                <p class="mt-1 text-sm text-slate-500">
                  Xin chào {currentUser().name}. Tại đây bạn có thể tạo và xem các đợt đóng góp.
                </p>
              </div>
              <Show when={canCreate()}>
                <button
                  type="button"
                  onClick={() => setShowForm(!showForm())}
                  class={primaryBtn}
                >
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
                <h2 class="text-lg font-semibold text-slate-900">
                  Tạo đợt đóng góp mới
                </h2>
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
                    <input
                      type="date"
                      required
                      class={inputClass}
                      {...bind("startDate")}
                    />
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

            <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 class="font-semibold text-slate-900">Danh sách đợt đóng góp</h2>
                  <p class="mt-1 text-xs text-slate-500">
                    {donationList()?.length ?? 0} đợt trong cơ sở dữ liệu
                  </p>
                </div>
                <button
                  type="button"
                  onClick={refreshDonations}
                  disabled={refreshing()}
                  aria-busy={refreshing()}
                  class="text-sm font-medium text-indigo-600 hover:underline disabled:cursor-wait disabled:opacity-60"
                >
                  {refreshing() ? "Đang làm mới..." : "Làm mới"}
                </button>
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
                    <div class="overflow-x-auto">
                      <table class="min-w-full divide-y divide-slate-200 text-sm">
                        <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                          <tr>
                            <th class="px-4 py-3">Tên đợt đóng góp</th>
                            <th class="px-4 py-3">Ngày bắt đầu</th>
                            <th class="px-4 py-3">Ngày kết thúc</th>
                            <Show when={canCreate()}>
                              <th class="px-4 py-3 text-right">Thao tác</th>
                            </Show>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                          <For each={items()}>
                            {(donation) => (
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
                                <Show when={canCreate()}>
                                  <td class="whitespace-nowrap px-4 py-3 text-right">
                                    <button
                                      type="button"
                                      disabled={deletingId() !== null || refreshing()}
                                      onClick={() => deleteDonation(donation)}
                                      class="rounded border border-red-200 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      {deletingId() === donation.donation_id
                                        ? "Đang xóa..."
                                        : "Xóa"}
                                    </button>
                                  </td>
                                </Show>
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
