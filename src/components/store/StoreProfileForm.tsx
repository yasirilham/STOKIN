"use client";

import { useActionState } from "react";
import { saveStoreProfileAction } from "@/app/actions/store";
import type { ActionState } from "@/app/actions/auth";
import { FormAlert } from "@/components/ui/FormAlert";

const INITIAL_STATE: ActionState = {};

export function StoreProfileForm({
  initialName,
  initialAddress,
  initialPhone,
}: {
  initialName: string;
  initialAddress: string;
  initialPhone: string;
}) {
  const [state, formAction, pending] = useActionState(
    saveStoreProfileAction,
    INITIAL_STATE
  );

  return (
    <form action={formAction} className="space-y-4">
      <FormAlert error={state.error} success={state.success} />

      <div>
        <label
          htmlFor="name"
          className="block text-sm font-medium text-slate-700 mb-1"
        >
          Nama Toko <span className="text-rose-600">*</span>
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          defaultValue={initialName}
          placeholder="Contoh: Toko Sembako Berkah"
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
      </div>

      <div>
        <label
          htmlFor="phone"
          className="block text-sm font-medium text-slate-700 mb-1"
        >
          Nomor Kontak / WhatsApp
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          defaultValue={initialPhone}
          placeholder="Contoh: 081234567890"
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
      </div>

      <div>
        <label
          htmlFor="address"
          className="block text-sm font-medium text-slate-700 mb-1"
        >
          Alamat Toko
        </label>
        <textarea
          id="address"
          name="address"
          rows={3}
          defaultValue={initialAddress}
          placeholder="Contoh: Jl. Pemuda No. 12, Kota Tegal"
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-600 px-5 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
      >
        {pending ? "Menyimpan..." : "Simpan Profil Toko"}
      </button>
    </form>
  );
}
