"use server";

import { revalidatePath } from "next/cache";
import { getPublicSupabaseEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validateLicenseCode } from "@/lib/validation/auth";
import type { ActionState } from "@/app/actions/auth";

export async function activateLicenseAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!getPublicSupabaseEnv()) {
    return { error: "Koneksi Supabase belum dikonfigurasi di .env.local." };
  }

  const parsed = validateLicenseCode(String(formData.get("code") ?? ""));
  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("activate_license", {
    p_code: parsed.data,
  });

  if (error) {
    return {
      error:
        error.message || "Gagal mengaktifkan lisensi. Periksa kode Anda.",
    };
  }

  revalidatePath("/aktivasi-lisensi");
  revalidatePath("/profil-toko");
  revalidatePath("/pengaturan");
  revalidatePath("/", "layout");
  return { success: "Lisensi berhasil diaktifkan untuk toko Anda." };
}
