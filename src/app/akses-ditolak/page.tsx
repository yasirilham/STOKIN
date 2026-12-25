import Link from "next/link";
import { ShieldAlert } from "lucide-react";

const REASON_DETAILS: Record<
  string,
  { title: string; message: string; actionHref: string; actionLabel: string }
> = {
  "akun-nonaktif": {
    title: "Akun Tidak Aktif",
    message:
      "Akun pemilik toko Anda saat ini dinonaktifkan. Hubungi admin Stokin untuk mengaktifkan kembali akses.",
    actionHref: "/login",
    actionLabel: "Kembali ke Halaman Masuk",
  },
  "lisensi-tidak-valid": {
    title: "Lisensi Tidak Valid",
    message:
      "Lisensi toko Anda tidak valid atau telah dicabut. Periksa status lisensi atau hubungi admin Stokin.",
    actionHref: "/aktivasi-lisensi",
    actionLabel: "Lihat Status Lisensi",
  },
  "sesi-berakhir": {
    title: "Sesi Telah Berakhir",
    message:
      "Sesi login Anda sudah habis. Silakan masuk kembali untuk melanjutkan.",
    actionHref: "/login",
    actionLabel: "Masuk Kembali",
  },
  "khusus-pro": {
    title: "Fitur Khusus Paket Pro",
    message:
      "Fitur Supplier, Pembelian, POS, dan Laporan Penjualan hanya tersedia untuk toko dengan lisensi Paket Pro.",
    actionHref: "/dashboard",
    actionLabel: "Kembali ke Dashboard",
  },
};

export default async function AccessDeniedPage({
  searchParams,
}: {
  searchParams: Promise<{ alasan?: string }>;
}) {
  const params = await searchParams;
  const detail =
    (params.alasan && REASON_DETAILS[params.alasan]) ||
    REASON_DETAILS["sesi-berakhir"];

  return (
    <div className="max-w-md mx-auto">
      <div className="rounded-2xl bg-white p-6 border border-rose-200 shadow-sm space-y-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">{detail.title}</h1>
        <p className="text-sm text-slate-600">{detail.message}</p>
        <div className="pt-2">
          <Link
            href={detail.actionHref}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            {detail.actionLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
