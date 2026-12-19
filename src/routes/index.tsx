import { A } from "@solidjs/router";

export default function Home() {
  return (
    <main class="min-h-screen bg-slate-50 p-4 sm:p-6">
      <div class="mx-auto flex min-h-[80vh] max-w-4xl flex-col items-center justify-center text-center">
        <span class="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          Hệ thống quản lý chung cư
        </span>
        <h1 class="mt-4 text-4xl font-bold text-slate-900 sm:text-5xl">BlueMoon</h1>
        <p class="mt-3 max-w-xl text-sm text-slate-500 sm:text-base">Hệ thống quản lý chung cư</p>

        <div class="mt-8 flex flex-wrap justify-center gap-3">
          <A
            href="/login"
            class="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Đăng nhập
          </A>
        </div>
      </div>
    </main>
  );
}
