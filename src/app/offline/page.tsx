import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="max-w-lg mx-auto">
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <WifiOff className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Anda Sedang Offline
        </h1>
        <p className="text-sm text-slate-600">
          Halaman yang diminta belum tersimpan di perangkat. Saat offline, Anda
          tetap dapat mencatat <strong>Stok Masuk</strong> dan{" "}
          <strong>Stok Keluar</strong> untuk produk yang sudah tersimpan di
          perangkat.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/stok-masuk"
            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Catat Stok Masuk
          </Link>
          <Link
            href="/stok-keluar"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 min-h-[44px] text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Catat Stok Keluar
          </Link>
          <Link
            href="/status-sinkronisasi"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 min-h-[44px] text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Status Sinkronisasi
          </Link>
        </div>
      </div>
    </div>
  );
}
