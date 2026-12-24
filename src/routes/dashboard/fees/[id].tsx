import { A, createAsync, revalidate, useAction, useParams } from "@solidjs/router";
import { createSignal, For, Show } from "solid-js";
import { createStore } from "solid-js/store";
import { requireUserQuery } from "~/lib/auth";
import { getRemainingAmount } from "~/lib/fee-filters";
import {
  createFeePaymentAction,
  deleteFeePaymentAction,
  getFeePaymentsQuery,
  getFeesQuery,
} from "~/lib/fees";
import type { FeePayment } from "~/types/Payments";
import { UserRole } from "~/types/User";

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const cardClass = "rounded-xl border border-slate-200 bg-white shadow-sm";
const baseQR = `https://img.vietqr.io/image/MB-1111111111-compact2.svg?`;
const formatCurrency = (amount: number) => `${amount.toLocaleString("vi-VN")} đ`;
const formatDate = (value: string) => {
  if (!value) return "Chưa cập nhật";
  const [y, m, d] = value.slice(0, 10).split("-");
  return d ? `${d}/${m}/${y}` : value;
};
const today = () => new Date().toLocaleDateString("en-CA"); // yyyy-mm-dd, local time
const emptyForm = () => ({ amount: "", paymentDate: today() });

export default function RecordPaymentPage() {
  const params = useParams();
  const user = createAsync(() => requireUserQuery());
  const fees = createAsync(() => getFeesQuery());
  const payments = createAsync(() => getFeePaymentsQuery(params.id!));
  const submitPayment = useAction(createFeePaymentAction);
  const submitDeletion = useAction(deleteFeePaymentAction);

  const [form, setForm] = createStore(emptyForm());
  const [saving, setSaving] = createSignal(false);
  const [deletingId, setDeletingId] = createSignal<FeePayment["id"] | null>(null);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");

  const fee = () => {
    const result = fees();
    return result?.ok ? result.data.find((f) => String(f.id) === params.id) : undefined;
  };
  const feeMessage = () => {
    const result = fees();
    if (!result) return "Đang tải dữ liệu...";
    return result.ok ? "Không tìm thấy khoản phí." : result.error;
  };
  const history = () => {
    const result = payments();
    return result?.ok ? result.data : [];
  };
  const historyMessage = () => {
    const result = payments();
    if (!result) return "Đang tải lịch sử...";
    return result.ok ? "Chưa có lần thanh toán nào." : result.error;
  };

  const canDelete = () => {
    const role = user()?.role;
    return role === UserRole.ADMIN || role === UserRole.MANAGER || role === UserRole.STAFF;
  };

  const deletePayment = async (payment: FeePayment) => {
    const confirmed = window.confirm(
      `Bạn có chắc muốn xóa lần thanh toán ${formatCurrency(payment.amount)}?`,
    );
    if (!confirmed || deletingId()) return;

    setDeletingId(payment.id);
    setError("");
    setNotice("");
    try {
      const result = await submitDeletion({ paymentId: payment.id });
      if (!result.ok) throw new Error(result.error);
      setNotice("Đã xóa lần thanh toán.");
      await revalidate([getFeesQuery.key, getFeePaymentsQuery.key]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi khi xóa thanh toán.");
    } finally {
      setDeletingId(null);
    }
  };

  const save = async (event: SubmitEvent) => {
    event.preventDefault();
    const current = fee();
    if (saving() || !current) return;
    setError("");
    setNotice("");
    const amount = Number(form.amount);
    if (!(amount > 0 && amount <= getRemainingAmount(current))) {
      setError("Số tiền phải lớn hơn 0 và không vượt quá số còn thiếu.");
      return;
    }
    setSaving(true);
    try {
      const result = await submitPayment({
        feeId: params.id!,
        amount,
        paymentDate: new Date(`${form.paymentDate}T00:00:00`).toISOString(),
      });
      if (!result.ok) throw new Error(result.error);
      setForm(emptyForm());
      setNotice("Ghi nhận thanh toán thành công!");
      await revalidate([getFeesQuery.key, getFeePaymentsQuery.key]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã xảy ra lỗi khi ghi nhận thanh toán.");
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
            <A href="/dashboard/fees" class="text-sm text-indigo-600 hover:underline">
              ← Quay lại danh sách khoản phí
            </A>
            <h1 class="mt-2 text-2xl font-bold text-slate-900">Thanh toán khoản phí</h1>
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

          <Show when={fee()} fallback={<p class="text-sm text-slate-500">{feeMessage()}</p>}>
            {(f) => (
              <>
                <section class={`${cardClass} p-5`}>
                  <h2 class="text-lg font-semibold text-slate-900">
                    Phòng {f().householdNumber}: {f().feeName}
                  </h2>
                  <p class="mt-1 text-sm text-slate-500">
                    Hạn đóng {formatDate(f().dueDate)}. Trạng thái: {f().status}
                  </p>
                  <dl class="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                    <div>
                      <dt class="text-slate-500">Phải đóng</dt>
                      <dd class="text-xl font-bold text-slate-900">
                        {formatCurrency(f().amountDue)}
                      </dd>
                    </div>
                    <div>
                      <dt class="text-slate-500">Đã đóng</dt>
                      <dd class="text-xl font-bold text-green-700">
                        {formatCurrency(f().paidAmount)}
                      </dd>
                    </div>
                    <div>
                      <dt class="text-slate-500">Còn thiếu</dt>
                      <dd class="text-xl font-bold text-red-600">
                        {formatCurrency(getRemainingAmount(f()))}
                      </dd>
                    </div>
                  </dl>
                </section>
                <Show when={getRemainingAmount(f()) > 0}>
                  <PaymentQR
                    household={f().householdNumber}
                    feeId={f().id}
                    typed={form.amount}
                    remaining={getRemainingAmount(f())}
                  />
                </Show>
                <Show when={getRemainingAmount(f()) > 0}>
                  <form
                    onSubmit={save}
                    class={`${cardClass} grid grid-cols-1 gap-4 p-5 sm:grid-cols-2`}
                  >
                    <h2 class="text-lg font-semibold text-slate-900 sm:col-span-2">
                      Ghi nhận thanh toán
                    </h2>
                    <label class="text-sm font-medium text-slate-700">
                      Số tiền (VND)
                      <input
                        type="number"
                        required
                        min="1"
                        step="1"
                        max={getRemainingAmount(f())}
                        class={inputClass}
                        value={form.amount}
                        onInput={(e) => setForm("amount", e.currentTarget.value)}
                      />
                    </label>
                    <label class="text-sm font-medium text-slate-700">
                      Ngày thanh toán
                      <input
                        type="date"
                        required
                        max={today()}
                        class={inputClass}
                        value={form.paymentDate}
                        onInput={(e) => setForm("paymentDate", e.currentTarget.value)}
                      />
                    </label>
                    <div class="sm:col-span-2">
                      <button
                        type="submit"
                        disabled={saving()}
                        class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      >
                        {saving() ? "Đang lưu..." : "Ghi nhận thanh toán"}
                      </button>
                    </div>
                  </form>
                </Show>

                <section class={`${cardClass} overflow-hidden`}>
                  <h2 class="border-b border-slate-200 px-5 py-4 font-semibold text-slate-900">
                    Lịch sử thanh toán
                  </h2>
                  <Show
                    when={history().length > 0}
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
                            <th class="px-4 py-3">Mã phiếu</th>
                            <th class="px-4 py-3">Ngày</th>
                            <th class="px-4 py-3 text-right">Số tiền</th>
                            <Show when={canDelete()}>
                              <th class="px-4 py-3 text-center">Hành động</th>
                            </Show>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                          <For each={history()}>
                            {(p) => (
                              <tr class="hover:bg-slate-50">
                                <td class="px-4 py-3 text-slate-600">{p.id}</td>
                                <td class="whitespace-nowrap px-4 py-3 text-slate-600">
                                  {new Date(p.paymentDate).toLocaleDateString("vi-VN")}
                                </td>
                                <td class="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-900">
                                  {formatCurrency(p.amount)}
                                </td>
                                <Show when={canDelete()}>
                                  <td class="whitespace-nowrap px-4 py-3 text-center">
                                    <button
                                      type="button"
                                      disabled={deletingId() !== null}
                                      onClick={() => deletePayment(p)}
                                      class="rounded border border-red-200 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      {deletingId() === p.id ? "Đang xóa..." : "Xóa"}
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
                </section>
              </>
            )}
          </Show>
        </div>
      </main>
    </Show>
  );
}

function PaymentQR(props: {
  household: string;
  feeId: string | number;
  typed: string;
  remaining: number;
}) {
  const amount = () => {
    const n = Number(props.typed);
    return Number.isInteger(n) && n > 0 && n <= props.remaining ? n : props.remaining;
  };

  const info = () => `P${props.household} PHI ${String(props.feeId).slice(0, 8)}`.toUpperCase();
  const src = () =>
    `${baseQR}?${new URLSearchParams({
      amount: String(amount()),
      addInfo: info(),
      accountName: "BLUEMOON",
    })}`;

  return (
    <section class="flex flex-col items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-start">
      <img src={src()} alt="Mã VietQR chuyển khoản" class="w-64 max-w-full" />
      <div class="text-md text-slate-600">
        <h2 class="text-lg font-semibold text-slate-900">Chuyển khoản qua VietQR</h2>
        <p class="mt-2">
          Số tiền: <strong class="text-slate-900">{amount().toLocaleString("vi-VN")} đ</strong>
        </p>
        <p class="mt-1">
          Nội dung: <strong class="text-slate-900">{info()}</strong>
        </p>
        <p class="mt-3">Sau khi nhận được tiền, hãy ghi nhận thanh toán vào biểu mẫu.</p>
      </div>
    </section>
  );
}
