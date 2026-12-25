import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Server,
  ShieldAlert,
  Store,
  XCircle,
} from "lucide-react";
import { LicenseActivationForm } from "@/components/license/LicenseActivationForm";
import { StoreProfileForm } from "@/components/store/StoreProfileForm";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { checkSupabaseHealth } from "@/lib/supabase/health";

export const dynamic = "force-dynamic";

function SystemStatusBadge({
  status,
}: {
  status: "connected" | "not_configured" | "error";
}) {
  if (status === "connected") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
        Terhubung
      </span>
    );
  }

  if (status === "not_configured") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        Menunggu Konfigurasi
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700">
      <XCircle className="h-4 w-4" aria-hidden="true" />
      Gagal Terhubung
    </span>
  );
}

export default async function SettingsPage() {
  const ctx = await getAccountContext();
  const health = await checkSupabaseHealth();

  if (!ctx.configured) {
    redirect("/status");
  }

  const redirectTo = resolveAccessRedirect(ctx.status, "/pengaturan");
  if (redirectTo) {
    redirect(redirectTo);
  }

  const envItems = [
    {
      name: "NEXT_PUBLIC_SUPABASE_URL",
      ready: health.hasUrl,
      scope: "Publik (Browser & Server)",
    },
    {
      name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      ready: health.hasAnonKey,
      scope: "Publik (Browser & Server)",
    },
    {
      name: "SUPABASE_SERVICE_ROLE_KEY",
      ready: health.hasServiceRoleKey,
      scope: "Khusus Server",
    },
  ];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Pengaturan
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola profil toko, status lisensi, dan kesiapan sistem dalam satu
          halaman.
        </p>
      </div>

      {/* 1. Profil Toko */}
      <section
        id="profil-toko"
        className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <Store className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Profil Toko
            </h2>
            <p className="text-xs text-slate-500">
              Identitas toko yang tampil di laporan dan catatan stok.
            </p>
          </div>
        </div>

        <StoreProfileForm
          initialName={ctx.store?.name ?? ""}
          initialAddress={ctx.store?.address ?? ""}
          initialPhone={ctx.store?.phone ?? ""}
        />
      </section>

      {/* 2. Lisensi */}
      <section
        id="lisensi"
        className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <KeyRound className="h-5 w-5 text-emerald-700" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">Lisensi</h2>
            <p className="text-xs text-slate-500">
              Satu kode lisensi berlaku seumur hidup untuk satu toko (Basic /
              Pro).
            </p>
          </div>
        </div>

        {ctx.status === "active" && ctx.license ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              <span className="text-sm font-semibold text-slate-900">
                Lisensi Toko Aktif
              </span>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Toko</dt>
                <dd className="font-semibold text-slate-900">
                  {ctx.store?.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Paket</dt>
                <dd className="font-semibold uppercase text-emerald-700">
                  {ctx.license.plan}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Kode Lisensi</dt>
                <dd className="font-mono text-xs bg-white border border-slate-200 inline-block px-2 py-1 rounded text-slate-800 mt-0.5">
                  {ctx.license.code}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Masa Berlaku</dt>
                <dd className="font-medium text-slate-900">Tidak kedaluwarsa</dd>
              </div>
            </dl>
          </div>
        ) : ctx.status === "invalid_license" ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2">
            <div className="flex items-center gap-2 text-rose-700">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              <span className="text-sm font-semibold">
                Lisensi Tidak Valid atau Dicabut
              </span>
            </div>
            <p className="text-xs text-rose-800">
              Status lisensi saat ini:{" "}
              <code className="font-mono">{ctx.license?.status}</code>. Hubungi
              admin Stokin untuk bantuan.
            </p>
          </div>
        ) : !ctx.store ? (
          <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3.5">
            Simpan profil toko di bagian atas terlebih dahulu sebelum
            mengaktifkan kode lisensi.
          </p>
        ) : (
          <LicenseActivationForm />
        )}
      </section>

      {/* 3. Status Sistem */}
      <section
        id="status-sistem"
        className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <Server className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Status Sistem
              </h2>
              <p className="text-xs text-slate-500">
                Koneksi database dan autentikasi Stokin.
              </p>
            </div>
          </div>
          <SystemStatusBadge status={health.status} />
        </div>

        <p className="text-sm text-slate-700">
          {health.status === "connected"
            ? "Aplikasi siap digunakan dan terhubung ke layanan database."
            : health.status === "not_configured"
              ? "Server aplikasi aktif, tetapi kredensial database belum dipasang."
              : "Aplikasi tidak dapat terhubung ke layanan database. Periksa koneksi internet atau konfigurasi."}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Link
            href="/status-sinkronisasi"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Buka Status Sinkronisasi Offline →
          </Link>
        </div>

        <details className="border-t border-slate-200 pt-3">
          <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-800 select-none">
            Detail Teknis (Pengembang)
          </summary>

          <div className="mt-3 space-y-3">
            <p className="text-xs text-slate-600">{health.message}</p>
            <ul className="divide-y divide-slate-100">
              {envItems.map((item) => (
                <li
                  key={item.name}
                  className="py-2 flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <code className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-800">
                      {item.name}
                    </code>
                    <p className="text-xs text-slate-500 mt-0.5">{item.scope}</p>
                  </div>
                  <span
                    className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                      item.ready
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {item.ready ? "Tersedia" : "Belum diisi"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </details>
      </section>
    </div>
  );
}
