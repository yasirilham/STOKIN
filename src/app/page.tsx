import Link from "next/link";
import { ArrowRight, CheckCircle2, KeyRound, Store } from "lucide-react";
import { getAccountContext } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const ctx = await getAccountContext();

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
          Stokin • Pencatatan Stok UMKM
        </p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {ctx.store
            ? `Toko ${ctx.store.name}`
            : "Kelola Stok Toko Lebih Rapi"}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
          {ctx.status === "active"
            ? "Akun, profil toko, dan lisensi Anda sudah aktif. Modul kategori, produk, dan mutasi stok akan hadir pada tahap berikutnya."
            : "Masuk atau daftar akun pemilik, lengkapi profil toko, lalu aktifkan kode lisensi Anda untuk mulai mencatat stok barang."}
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          {!ctx.user ? (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                <span>Masuk ke Akun</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/daftar"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 min-h-[44px] text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <span>Daftar Pemilik Toko</span>
              </Link>
            </>
          ) : ctx.status === "needs_store" ? (
            <Link
              href="/profil-toko"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              <span>Lengkapi Profil Toko</span>
            </Link>
          ) : ctx.status === "needs_license" || ctx.status === "invalid_license" ? (
            <Link
              href="/aktivasi-lisensi"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>Aktifkan Lisensi Toko</span>
            </Link>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                <span>Buka Dashboard Persediaan</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/produk"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 min-h-[44px] text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <span>Kelola Produk</span>
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900">
          Alur Penyiapan Akun &amp; Toko
        </h2>
        <ol className="mt-4 divide-y divide-slate-100">
          <li className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900">
                1. Akun Pemilik &amp; Verifikasi Email
              </p>
              <p className="text-xs text-slate-500">
                Satu akun pemilik mengelola satu toko.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                ctx.user
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {ctx.user && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
              {ctx.user ? "Selesai" : "Menunggu"}
            </span>
          </li>

          <li className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900">
                2. Profil Toko
              </p>
              <p className="text-xs text-slate-500">
                Nama toko, alamat, dan nomor kontak.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                ctx.store
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {ctx.store && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
              {ctx.store ? "Selesai" : "Belum diisi"}
            </span>
          </li>

          <li className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900">
                3. Aktivasi Lisensi
              </p>
              <p className="text-xs text-slate-500">
                Masukkan kode lisensi sekali pakai untuk mengaktifkan fitur.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                ctx.status === "active"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {ctx.status === "active" && (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {ctx.status === "active"
                ? `Aktif (${ctx.license?.plan.toUpperCase()})`
                : "Belum Aktif"}
            </span>
          </li>
        </ol>
      </section>
    </div>
  );
}
