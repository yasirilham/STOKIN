import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export default function ResetPasswordPage() {
  return (
    <div className="max-w-md mx-auto">
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Buat Kata Sandi Baru
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Masukkan kata sandi baru untuk akun Stokin Anda.
          </p>
        </div>

        <ResetPasswordForm />
      </div>
    </div>
  );
}
