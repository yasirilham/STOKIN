"use client";

import { useActionState } from "react";
import { activateLicenseAction } from "@/app/actions/license";
import type { ActionState } from "@/app/actions/auth";
import { FormAlert } from "@/components/ui/FormAlert";

const INITIAL_STATE: ActionState = {};

export function LicenseActivationForm({ disabled }: { disabled?: boolean }) {
  const [state, formAction, pending] = useActionState(
    activateLicenseAction,
    INITIAL_STATE
  );

  return (
    <form action={formAction} className="space-y-4">
      <FormAlert error={state.error} success={state.success} />

      <div>
        <label
          htmlFor="code"
          className="block text-sm font-medium text-slate-700 mb-1"
        >
          Kode Lisensi
        </label>
        <input
          id="code"
          name="code"
          type="text"
          required
          disabled={disabled}
          placeholder="Contoh: STOKIN-BASIC-XXXX"
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono uppercase text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-100"
        />
      </div>

      <button
        type="submit"
        disabled={pending || disabled}
        className="rounded-lg bg-emerald-600 px-5 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
      >
        {pending ? "Mengaktifkan..." : "Aktifkan Lisensi"}
      </button>
    </form>
  );
}
