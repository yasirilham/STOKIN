import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getAccountContext } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const ctx = await getAccountContext();
  if (ctx.user && ctx.status !== "inactive_account") {
    redirect("/profil-toko");
  }

  return (
    <div className="max-w-md mx-auto">
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Daftar Akun Pemilik Toko
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Satu akun mengelola satu toko. Verifikasi email diperlukan setelah
            mendaftar.
          </p>
        </div>

        <RegisterForm />

        <p className="text-sm text-slate-600 text-center pt-2 border-t border-slate-100">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
