import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, ShieldAlert } from "lucide-react";
import { LicenseActivationForm } from "@/components/license/LicenseActivationForm";
import { getAccountContext } from "@/lib/auth/session";
import { resolveAccessRedirect } from "@/lib/auth/access";

export const dynamic = "force-dynamic";

export default async function LicenseActivationPage() {
  const ctx = await getAccountContext();

  if (!ctx.configured) {
    return (
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-3">
        <h1 className="text-xl font-bold text-slate-900">Aktivasi Lisensi</h1>
        <p className="text-sm text-slate-600">
          Koneksi database Supabase belum dikonfigurasi.
        </p>
        <Link
          href="/status"
          className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:underline"
        >
          <span>Periksa Status Sistem</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const redirectTo = resolveAccessRedirect(ctx.status, "/aktivasi-lisensi");
  if (redirectTo) {
    redirect(redirectTo);
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Aktivasi Lisensi
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Satu kode lisensi berlaku seumur hidup untuk satu toko (paket Basic
          atau Pro).
        </p>
      </div>

      {ctx.status === "active" && ctx.license ? (
        <section className="rounded-2xl bg-white p-6 border border-emerald-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Lisensi Toko Aktif
            </h2>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
            <div>
              <dt className="text-slate-500">Toko</dt>
              <dd className="font-semibold text-slate-900">{ctx.store?.name}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Paket</dt>
              <dd className="font-semibold uppercase text-emerald-700">
                {ctx.license.plan}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Kode Lisensi</dt>
              <dd className="font-mono text-xs bg-slate-100 inline-block px-2 py-1 rounded text-slate-800">
                {ctx.license.code}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Masa Berlaku</dt>
              <dd className="font-medium text-slate-900">Tidak kedaluwarsa</dd>
            </div>
          </dl>
        </section>
      ) : ctx.status === "invalid_license" ? (
        <section className="rounded-2xl bg-white p-6 border border-rose-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5 text-rose-700">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Lisensi Tidak Valid atau Dicabut
            </h2>
          </div>
          <p className="text-sm text-slate-600">
            Status lisensi toko Anda saat ini tidak aktif (
            <code className="font-mono text-xs">{ctx.license?.status}</code>).
            Silakan hubungi admin Stokin untuk bantuan lebih lanjut.
          </p>
        </section>
      ) : (
        <section className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4">
          <LicenseActivationForm />
        </section>
      )}
    </div>
  );
}
