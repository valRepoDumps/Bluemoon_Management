import { A, createAsync, useAction, useNavigate, useParams } from "@solidjs/router";
import { createSignal, For, Show } from "solid-js";
import {
  deleteHouseholdAction,
  getHouseholdQuery,
  setHeadOfHouseholdAction,
} from "~/lib/households";
import { addResidentAction, removeResidentAction, updateResidentAction } from "~/lib/residents";
import { ResidentID } from "~/types/Ids";
import { getFormattedDate, getToday } from "~/utils/time";

const inputClass = "w-full rounded-lg border border-slate-300 px-3 py-2";

export default function HouseholdDetailPage() {
  const params = useParams();
  const navigate = useNavigate();
  const result = createAsync(() => getHouseholdQuery(params.id!));
  const addResident = useAction(addResidentAction);
  const removeResident = useAction(removeResidentAction);
  const updateResident = useAction(updateResidentAction);
  const deleteHousehold = useAction(deleteHouseholdAction);
  const setHeadOfHousehold = useAction(setHeadOfHouseholdAction);

  const [editing, setEditing] = createSignal<{ id: string; relationship: string } | null>(null);
  const isHead = () => editing()?.id === household()?.head?.id;

  const cancelEdit = () => {
    setEditing(null);
    formRef?.reset();
  };

  const startEdit = (r: {
    id: string;
    name: string;
    phoneNumber: string | null;
    birthDate: string | null;
    relationship: string;
  }) => {
    setEditing(r);
    const field = (name: string) =>
      formRef!.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;
    field("name").value = r.name;
    field("phoneNumber").value = r.phoneNumber ?? "";
    field("birthDate").value = r.birthDate?.slice(0, 10) ?? "";
    if (r.id !== household()?.head?.id) field("relationship").value = r.relationship;
    field("name").focus();
  };
  let formRef: HTMLFormElement | undefined;
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");

  const household = () => {
    const res = result();
    return res?.ok ? res.data : undefined;
  };
  const loadError = () => {
    const res = result();
    return res && !res.ok ? res.error : undefined;
  };

  const run = async (task: () => Promise<{ ok: boolean; error?: string }>) => {
    if (busy()) return false;
    setBusy(true);
    setError("");
    try {
      const res = await task();
      if (!res.ok) setError(res.error ?? "Đã xảy ra lỗi.");
      return res.ok;
    } catch {
      setError("Đã xảy ra lỗi.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async (e: SubmitEvent & { currentTarget: HTMLFormElement }) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? "");

    const input = {
      name: value("name"),
      phoneNumber: value("phoneNumber"),
      birthDate: value("birthDate"),
      relationship: value("relationship"),
    };
    const current = editing();
    const ok = await run(() =>
      current ? updateResident(params.id!, current.id, input) : addResident(params.id!, input),
    );
    if (ok) cancelEdit();
  };

  const handleRemove = (id: string, name: string) => {
    if (!confirm(`Xóa cư dân ${name}?`)) return;
    if (editing()?.id === id) cancelEdit();
    void run(() => removeResident(params.id!, id));
  };

  const handleDeleteHousehold = async (number: string | number) => {
    if (!confirm(`Xóa căn hộ ${number}?`)) return;
    const ok = await run(() => deleteHousehold(params.id!));
    if (ok) navigate("/dashboard/households", { replace: true });
  };

  const handleSetHead = (id: ResidentID, name: string) => {
    if (!confirm(`Đặt ${name} làm chủ hộ?`)) return;
    cancelEdit();
    void run(() => setHeadOfHousehold(params.id!, id));
  };
  return (
    <main class="mx-auto max-w-3xl space-y-6 p-6">
      <A href="/dashboard/households" class="text-sm text-indigo-600 hover:underline">
        ← Quay lại danh sách
      </A>

      <Show when={error()}>
        <p role="alert" class="text-sm text-red-700">
          {error()}
        </p>
      </Show>

      <Show when={household()} fallback={<p>{loadError() ?? "Đang tải dữ liệu..."}</p>}>
        {(h) => (
          <>
            <div class="flex flex-row justify-between">
              <div>
                <h1 class="text-2xl font-bold">Căn hộ {h().number}</h1>
                <p class="text-sm text-slate-500">
                  {h().status === "ACTIVE" ? "Đang sử dụng" : "Còn trống"} · {h().residents.length}{" "}
                  cư dân
                </p>
              </div>
              <button
                class="text-sm text-red-600 hover:underline disabled:opacity-50"
                onClick={() => {
                  handleDeleteHousehold(h().id);
                }}
              >
                Xóa
              </button>
            </div>

            <ul class="divide-y rounded-xl border border-slate-200 bg-white">
              <For each={h().residents} fallback={<li class="p-4">Chưa có cư dân.</li>}>
                {(r) => (
                  <li class="flex items-center justify-between gap-3 p-4">
                    <div>
                      <p class="font-semibold">
                        {r.name} · {r.relationship}
                      </p>
                      <p class="text-sm text-slate-500">
                        {r.phoneNumber || "Chưa có SĐT"} ·{" "}
                        {r.birthDate ? getFormattedDate(r.birthDate) : "Chưa có ngày sinh"}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy()}
                      onClick={() => startEdit(r)}
                      class="ml-auto text-sm text-indigo-600 hover:underline disabled:opacity-50"
                    >
                      Sửa
                    </button>
                    <Show when={r.id !== h().head?.id}>
                      <button
                        type="button"
                        disabled={busy()}
                        onClick={() => handleSetHead(r.id, r.name)}
                        class="text-sm text-indigo-600 hover:underline disabled:opacity-50"
                      >
                        Đặt làm chủ hộ
                      </button>
                    </Show>
                    <button
                      type="button"
                      disabled={busy()}
                      onClick={() => handleRemove(r.id, r.name)}
                      class="text-sm text-red-600 hover:underline disabled:opacity-50"
                    >
                      Xóa
                    </button>
                  </li>
                )}
              </For>
            </ul>

            <form ref={formRef} onSubmit={handleAdd} class="grid gap-3 sm:grid-cols-2">
              <h2 class="font-semibold sm:col-span-2">
                {editing() ? "Sửa cư dân" : "Thêm cư dân"}
              </h2>
              <input name="name" required maxLength={255} placeholder="Họ tên" class={inputClass} />
              <input
                name="phoneNumber"
                type="tel"
                maxLength={20}
                placeholder="Số điện thoại"
                class={inputClass}
              />
              <input
                name="birthDate"
                type="date"
                required
                max={getToday()}
                aria-label="Ngày sinh"
                class={inputClass}
              />
              <select
                name="relationship"
                required
                disabled={isHead() && !!editing()}
                aria-label="Quan hệ"
                class={inputClass}
              >
                <For each={["Vợ", "Chồng", "Con", "Bố", "Mẹ", "Khác"]}>
                  {(option) => <option value={option}>{option}</option>}
                </For>
                <Show
                  when={
                    editing() &&
                    !["Vợ", "Chồng", "Con", "Bố", "Mẹ", "Khác", "Chủ hộ"].includes(
                      editing()!.relationship,
                    )
                  }
                >
                  <option value={editing()!.relationship}>{editing()!.relationship}</option>
                </Show>
              </select>
              <button
                type="submit"
                disabled={busy()}
                class="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-60 sm:col-span-2"
              >
                {busy() ? "Đang lưu..." : editing() ? "Lưu thay đổi" : "Thêm cư dân"}
              </button>
              <Show when={editing()}>
                <button
                  type="button"
                  onClick={cancelEdit}
                  class="text-sm text-slate-600 sm:col-span-2"
                >
                  Hủy
                </button>
              </Show>
            </form>
          </>
        )}
      </Show>
    </main>
  );
}
