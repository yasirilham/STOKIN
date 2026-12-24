import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { getAccountContext } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

const NOTICE_MAP: Record<string, string> = {
  "sandi-diperbarui": "Kata sandi berhasil diperbarui. Silakan masuk.",
  "sesi-berakhir": "Sesi Anda telah berakhir. Silakan masuk kembali.",
  "tautan-tidak-valid": "Tautan verifikasi atau reset tidak valid atau sudah kedaluwarsa.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ alasan?: string }>;
}) {
  const ctx = await getAccountContext();
  if (ctx.user && ctx.status !== "inactive_account") {
    redirect("/profil-toko");
  }

  const params = await searchParams;
  const notice = params.alasan ? NOTICE_MAP[params.alasan] : undefined;

  return (
    <div className="max-w-md mx-auto">
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Masuk ke Stokin</h1>
          <p className="mt-1 text-sm text-slate-600">
            Gunakan email dan kata sandi pemilik toko.
          </p>
        </div>

        <LoginForm notice={notice} />

        <p className="text-sm text-slate-600 text-center pt-2 border-t border-slate-100">
          Belum punya akun?{" "}
          <Link
            href="/daftar"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Daftar sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}
