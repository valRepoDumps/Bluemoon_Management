import { A, createAsync, revalidate, useAction } from "@solidjs/router";
import { createMemo, createSignal, For, type JSX, Show, splitProps } from "solid-js";
import { createStore, unwrap } from "solid-js/store";
import { requireUserQuery } from "~/lib/auth";
import {
  createHouseholdAction,
  getHouseholdsQuery,
  updateHouseholdAction,
} from "~/lib/households";
import type { HouseholdView } from "~/server/service/households";
import { HouseholdStatus } from "~/types/Household";

const emptyForm = {
  number: "",
  status: HouseholdStatus.ACTIVE,
  headName: "",
  headPhone: "",
  headBirthDate: "",
};
type FormKey = "number" | "headName" | "headPhone" | "headBirthDate";
type StatusFilter = "ALL" | HouseholdStatus;

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const primaryBtn =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition";

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

const formatDate = (value: string) => {
  if (!value) return "Chưa cập nhật";
  const [y, m, d] = value.split("-");
  return d ? `${d}/${m}/${y}` : value;
};

const normalizeSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();

const matchesHousehold = (household: HouseholdView, rawQuery: string) => {
  const query = normalizeSearch(rawQuery);
  if (!query) return true;

  const candidates: string[] = [
    household.number,
    `h${household.number}`,
    `phong ${household.number}`,
  ];
  if (household.head) {
    candidates.push(household.head.name);
    if (household.head.phoneNumber) candidates.push(household.head.phoneNumber);
  }
  for (const resident of household.residents) {
    candidates.push(resident.name);
    if (resident.phoneNumber) candidates.push(resident.phoneNumber);
  }
  return candidates.some((field) => normalizeSearch(field).includes(query));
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

export default function HouseholdManagementPage() {
  const user = createAsync(() => requireUserQuery());
  const households = createAsync(() => getHouseholdsQuery());
  const submitCreate = useAction(createHouseholdAction);
  const submitUpdate = useAction(updateHouseholdAction);

  const [form, setForm] = createStore({ ...emptyForm });

  const bind = (key: FormKey) => ({
    value: form[key],
    onInput: (e: InputEvent & { currentTarget: HTMLInputElement }) =>
      setForm(key, e.currentTarget.value),
  });

  const [saving, setSaving] = createSignal(false);
  const [showForm, setShowForm] = createSignal(false);
  const [editing, setEditing] = createSignal<HouseholdView | null>(null);
  const [expandedId, setExpandedId] = createSignal<string | null>(null);
  const [searchQuery, setSearchQuery] = createSignal("");
  const [statusFilter, setStatusFilter] = createSignal<StatusFilter>("ALL");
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

  const hasActiveFilter = () =>
    searchQuery().trim().length > 0 || statusFilter() !== "ALL";

  const filteredList = createMemo(() => {
    const items = list();
    if (!items) return undefined;
    const query = searchQuery();
    const status = statusFilter();
    return items.filter(
      (h) =>
        (status === "ALL" || h.status === status) &&
        matchesHousehold(h, query),
    );
  });

  const headRequired = () => {
    const current = editing();
    if (!current) return true;
    return Boolean(
      current.head ||
        form.headName.trim() ||
        form.headPhone.trim() ||
        form.headBirthDate.trim(),
    );
  };

  const closeForm = () => {
    setShowForm(false);
    setEditing(null);
    setForm({ ...emptyForm });
  };

  const openCreateForm = () => {
    if (showForm() && !editing()) {
      closeForm();
      return;
    }
    setError("");
    setNotice("");
    setEditing(null);
    setForm({ ...emptyForm });
    setShowForm(true);
  };

  const openEditForm = (household: HouseholdView) => {
    setError("");
    setNotice("");
    setEditing(household);
    setForm({
      number: household.number,
      status: household.status,
      headName: household.head?.name ?? "",
      headPhone: household.head?.phoneNumber ?? "",
      headBirthDate: household.head?.birthDate ?? "",
    });
    setShowForm(true);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const refreshHouseholds = async () => {
    setError("");
    try {
      await revalidate(getHouseholdsQuery.key);
    } catch (err) {
      setError(errorMessage(err, "Lỗi làm mới danh sách."));
    }
  };

  const handleSubmit = async (event: SubmitEvent) => {
    event.preventDefault();
    if (saving()) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const current = editing();
      const data = unwrap(form);
      if (current) {
        const result = await submitUpdate({
          id: current.id,
          number: data.number,
          status: data.status,
          headName: data.headName,
          headPhone: data.headPhone,
          headBirthDate: data.headBirthDate,
        });
        if (!result.ok) throw new Error(result.error);
        setNotice(`Cập nhật hộ gia đình Phòng ${data.number.trim()} thành công!`);
      } else {
        const result = await submitCreate({
          number: data.number,
          headName: data.headName,
          headPhone: data.headPhone,
          headBirthDate: data.headBirthDate,
        });
        if (!result.ok) throw new Error(result.error);
        setNotice("Tạo hộ gia đình thành công!");
      }
      closeForm();
      await refreshHouseholds();
    } catch (err) {
      setError(
        errorMessage(
          err,
          editing()
            ? "Đã xảy ra lỗi khi cập nhật hộ gia đình."
            : "Đã xảy ra lỗi khi thêm hộ gia đình.",
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleExpanded = (id: string) => setExpandedId(expandedId() === id ? null : id);

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("ALL");
  };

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
                <p class="mt-1 text-sm text-slate-500">
                  Xin chào {currentUser().name}. Tại đây bạn có thể thêm, cập nhật, tìm kiếm hộ gia đình và xem thông tin cư dân.
                </p>
              </div>
              <button type="button" onClick={openCreateForm} class={primaryBtn}>
                {showForm() && !editing() ? "Đóng biểu mẫu" : "+ Thêm hộ gia đình"}
              </button>
            </div>

            <Show when={error()}>
              <div role="alert" class="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error()}
              </div>
            </Show>
            <Show when={notice()}>
              <div role="status" class="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
                {notice()}
              </div>
            </Show>

            <Show when={showForm()}>
              <section class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 class="text-lg font-semibold text-slate-900">
                  {editing()
                    ? `Cập nhật thông tin hộ gia đình – Phòng ${editing()!.number}`
                    : "Thông tin hộ gia đình mới"}
                </h2>
                <p class="mt-1 text-sm text-slate-500">
                  {editing()
                    ? "Chỉnh sửa số căn hộ, trạng thái sử dụng và thông tin chủ hộ."
                    : "Hộ mới được tạo kèm một cư dân đầu tiên với vai trò chủ hộ."}
                </p>
                <form onSubmit={handleSubmit} class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field
                    label="Số căn hộ"
                    required
                    maxLength={50}
                    placeholder="Ví dụ: 1206"
                    {...bind("number")}
                  />

                  <Show when={editing()}>
                    <label class="text-sm font-medium text-slate-700">
                      Trạng thái <span class="text-red-600">*</span>
                      <select
                        required
                        value={form.status}
                        onChange={(e) =>
                          setForm("status", e.currentTarget.value as HouseholdStatus)
                        }
                        class={inputClass}
                      >
                        <option value={HouseholdStatus.ACTIVE}>Đang sử dụng</option>
                        <option value={HouseholdStatus.VACANT}>Còn trống</option>
                      </select>
                    </label>
                  </Show>

                  <Field
                    label="Họ tên chủ hộ"
                    required={headRequired()}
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
                    required={headRequired()}
                    max={new Date().toISOString().slice(0, 10)}
                    {...bind("headBirthDate")}
                  />
                  <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
                    <button
                      type="submit"
                      disabled={saving()}
                      class={`${primaryBtn} disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      {saving()
                        ? "Đang lưu..."
                        : editing()
                          ? "Lưu thay đổi"
                          : "Lưu hộ gia đình"}
                    </button>
                    <button
                      type="button"
                      onClick={closeForm}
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
                  <h2 class="font-semibold text-slate-900">Danh sách hộ gia đình</h2>
                  <p class="mt-1 text-xs text-slate-500">
                    {hasActiveFilter()
                      ? `Hiển thị ${filteredList()?.length ?? 0} / ${list()?.length ?? 0} hộ`
                      : `${list()?.length ?? 0} hộ trong cơ sở dữ liệu`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={refreshHouseholds}
                  class="self-start text-sm font-medium text-indigo-600 hover:underline sm:self-auto"
                >
                  Làm mới
                </button>
              </div>

              <div class="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3 sm:flex-row sm:items-center">
                <div class="relative flex-1">
                  <input
                    type="search"
                    value={searchQuery()}
                    onInput={(e) => setSearchQuery(e.currentTarget.value)}
                    placeholder="Tìm theo số phòng, mã hộ (VD: 1203, H1203), tên cư dân hoặc số điện thoại..."
                    aria-label="Tìm kiếm hộ gia đình"
                    class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
                <select
                  aria-label="Lọc theo trạng thái hộ gia đình"
                  value={statusFilter()}
                  onChange={(e) => setStatusFilter(e.currentTarget.value as StatusFilter)}
                  class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value={HouseholdStatus.ACTIVE}>Đang sử dụng</option>
                  <option value={HouseholdStatus.VACANT}>Còn trống</option>
                </select>
                <Show when={hasActiveFilter()}>
                  <button
                    type="button"
                    onClick={clearFilters}
                    class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Xóa lọc
                  </button>
                </Show>
              </div>

              <Show
                when={filteredList()}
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
                      <div class="px-5 py-10 text-center text-sm text-slate-500">
                        <Show
                          when={hasActiveFilter()}
                          fallback={
                            <p>
                              Chưa có hộ gia đình nào. Hãy chọn “Thêm hộ gia đình” để tạo hộ đầu tiên.
                            </p>
                          }
                        >
                          <p>Không tìm thấy hộ gia đình nào phù hợp với điều kiện tìm kiếm.</p>
                          <button
                            type="button"
                            onClick={clearFilters}
                            class="mt-2 font-medium text-indigo-600 hover:underline"
                          >
                            Xóa bộ lọc
                          </button>
                        </Show>
                      </div>
                    }
                  >
                    <div class="overflow-x-auto">
                      <table class="min-w-full divide-y divide-slate-200 text-sm">
                        <thead class="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                          <tr>
                            <th class="px-4 py-3">Mã hộ</th>
                            <th class="px-4 py-3">Căn hộ</th>
                            <th class="px-4 py-3">Chủ hộ</th>
                            <th class="px-4 py-3">Số điện thoại</th>
                            <th class="px-4 py-3 text-center">Cư dân</th>
                            <th class="px-4 py-3 text-center">Trạng thái</th>
                            <th class="px-4 py-3 text-right">Thao tác</th>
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
                                  <td class="whitespace-nowrap px-4 py-3 font-semibold text-indigo-600">
                                    H{household.number}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                                    Phòng {household.number}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-slate-700">
                                    {household.head?.name ?? "Chưa có chủ hộ"}
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-slate-500">
                                    {household.head?.phoneNumber || "—"}
                                  </td>
                                  <td class="px-4 py-3 text-center">{household.residents.length}</td>
                                  <td class="whitespace-nowrap px-4 py-3 text-center">
                                    <span
                                      class={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                        household.status === HouseholdStatus.ACTIVE
                                          ? "bg-green-100 text-green-700"
                                          : "bg-slate-200 text-slate-600"
                                      }`}
                                    >
                                      {household.status === HouseholdStatus.ACTIVE
                                        ? "Đang sử dụng"
                                        : "Còn trống"}
                                    </span>
                                  </td>
                                  <td class="whitespace-nowrap px-4 py-3 text-right">
                                    <div class="inline-flex items-center gap-3">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openEditForm(household);
                                        }}
                                        class="font-medium text-slate-700 hover:text-indigo-600 hover:underline"
                                      >
                                        Sửa
                                      </button>
                                      <span class="text-indigo-600">
                                        {expandedId() === household.id ? "Thu gọn ▲" : "Xem ▼"}
                                      </span>
                                    </div>
                                  </td>
                                </tr>
                                <Show when={expandedId() === household.id}>
                                  <tr class="bg-indigo-50/40">
                                    <td colSpan={7} class="px-5 py-4">
                                      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <h3 class="font-semibold text-slate-800">
                                          Thông tin cư dân – căn hộ {household.number}
                                        </h3>
                                        <button
                                          type="button"
                                          onClick={() => openEditForm(household)}
                                          class="rounded-lg border border-indigo-200 bg-white px-3 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                                        >
                                          Chỉnh sửa thông tin hộ
                                        </button>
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
                                                  Điện thoại: {resident.phoneNumber || "Chưa cập nhật"}
                                                </p>
                                                <p class="mt-1 text-xs text-slate-500">
                                                  Ngày sinh: {formatDate(resident.birthDate)}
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