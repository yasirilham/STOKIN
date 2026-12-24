import Link from "next/link";
import { MailCheck } from "lucide-react";

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const params = await searchParams;
  const email = params.email;

  return (
    <div className="max-w-md mx-auto">
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <MailCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Periksa Email Anda
        </h1>
        <p className="text-sm text-slate-600">
          Kami telah mengirimkan tautan verifikasi ke{" "}
          {email ? (
            <strong className="text-slate-900">{email}</strong>
          ) : (
            "alamat email Anda"
          )}
          . Klik tautan tersebut untuk mengaktifkan akun lalu masuk ke Stokin.
        </p>
        <div className="pt-2">
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            Kembali ke Halaman Masuk
          </Link>
        </div>
      </div>
    </div>
  );
}
