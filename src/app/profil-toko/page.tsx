import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, KeyRound } from "lucide-react";
import { StoreProfileForm } from "@/components/store/StoreProfileForm";
import { getAccountContext } from "@/lib/auth/session";
import { resolveAccessRedirect } from "@/lib/auth/access";

export const dynamic = "force-dynamic";

export default async function StoreProfilePage() {
  const ctx = await getAccountContext();

  if (!ctx.configured) {
    return (
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-3">
        <h1 className="text-xl font-bold text-slate-900">Profil Toko</h1>
        <p className="text-sm text-slate-600">
          Koneksi database Supabase belum dikonfigurasi. Lengkapi{" "}
          <code className="font-mono text-xs">.env.local</code> terlebih dahulu.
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

  const redirectTo = resolveAccessRedirect(ctx.status, "/profil-toko");
  if (redirectTo) {
    redirect(redirectTo);
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Profil Toko
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Identitas toko yang akan tampil di laporan dan catatan stok Anda.
        </p>
      </div>

      {ctx.store && ctx.status !== "active" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-amber-900">
            <p className="font-semibold">Lisensi toko belum aktif</p>
            <p className="text-amber-800">
              Aktifkan kode lisensi agar fitur pencatatan stok dapat digunakan.
            </p>
          </div>
          <Link
            href="/aktivasi-lisensi"
            className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-3.5 min-h-[40px] text-xs font-semibold text-white hover:bg-amber-800"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>Aktivasi Lisensi</span>
          </Link>
        </div>
      )}

      <section className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm">
        <StoreProfileForm
          initialName={ctx.store?.name ?? ""}
          initialAddress={ctx.store?.address ?? ""}
          initialPhone={ctx.store?.phone ?? ""}
        />
      </section>
    </div>
  );
}
