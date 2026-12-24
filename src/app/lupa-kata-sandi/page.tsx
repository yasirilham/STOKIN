import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export default function ForgotPasswordPage() {
  return (
    <div className="max-w-md mx-auto">
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Reset Kata Sandi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Masukkan email akun Anda. Kami akan mengirimkan tautan untuk
            mengatur kata sandi baru.
          </p>
        </div>

        <ForgotPasswordForm />

        <p className="text-sm text-slate-600 text-center pt-2 border-t border-slate-100">
          Ingat kata sandi?{" "}
          <Link
            href="/login"
            className="font-semibold text-emerald-700 hover:underline"
          >
            Kembali masuk
          </Link>
        </p>
      </div>
    </div>
  );
}
