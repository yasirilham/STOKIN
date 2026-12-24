"use client";

import { useActionState } from "react";
import { forgotPasswordAction, type ActionState } from "@/app/actions/auth";
import { FormAlert } from "@/components/ui/FormAlert";

const INITIAL_STATE: ActionState = {};

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(
    forgotPasswordAction,
    INITIAL_STATE
  );

  return (
    <form action={formAction} className="space-y-4">
      <FormAlert error={state.error} success={state.success} />

      <div>
        <label
          htmlFor="email"
          className="block text-sm font-medium text-slate-700 mb-1"
        >
          Email Terdaftar
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="pemilik@tokoanda.id"
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
      >
        {pending ? "Mengirim..." : "Kirim Tautan Reset"}
      </button>
    </form>
  );
}
