"use server";

import { revalidatePath } from "next/cache";
import { getPublicSupabaseEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validateStoreProfileInput } from "@/lib/validation/auth";
import type { ActionState } from "@/app/actions/auth";

export async function saveStoreProfileAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!getPublicSupabaseEnv()) {
    return { error: "Koneksi Supabase belum dikonfigurasi di .env.local." };
  }

  const parsed = validateStoreProfileInput({
    name: String(formData.get("name") ?? ""),
    address: String(formData.get("address") ?? ""),
    phone: String(formData.get("phone") ?? ""),
  });

  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sesi Anda telah berakhir. Silakan login kembali." };
  }

  // Pastikan baris profil tersedia (misal jika akun dibuat sebelum migrasi 0001 dijalankan)
  const { data: profile, error: profileSelectError } = await supabase
    .from("profiles")
    .select("id, is_active")
    .eq("id", user.id)
    .maybeSingle<{ id: string; is_active: boolean }>();

  if (profileSelectError) {
    console.error(
      "[saveStoreProfileAction:profileSelect]",
      profileSelectError.code,
      profileSelectError.message
    );
    return {
      error: `Gagal membaca profil akun (${profileSelectError.code ?? "ERR"}: ${profileSelectError.message}).`,
    };
  }

  if (!profile) {
    const fullName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name.trim() || null
        : null;

    const { error: profileError } = await supabase.from("profiles").insert({
      id: user.id,
      email: user.email ?? "",
      full_name: fullName,
      is_active: true,
    });

    if (profileError) {
      console.error("[saveStoreProfileAction:profile]", profileError.code, profileError.message);
      return {
        error: `Profil akun belum tersedia (${profileError.code ?? "ERR"}: ${profileError.message}).`,
      };
    }
  } else if (!profile.is_active) {
    return { error: "Akun Anda tidak aktif. Hubungi admin Stokin." };
  }

  const { data: existingStore } = await supabase
    .from("stores")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle<{ id: string }>();

  if (existingStore) {
    const { error } = await supabase
      .from("stores")
      .update({
        name: parsed.data.name,
        address: parsed.data.address,
        phone: parsed.data.phone,
      })
      .eq("id", existingStore.id)
      .eq("owner_id", user.id);

    if (error) {
      console.error("[saveStoreProfileAction:update]", error.code, error.message);
      return {
        error: `Gagal memperbarui profil toko (${error.message}).`,
      };
    }
  } else {
    const { error } = await supabase.from("stores").insert({
      owner_id: user.id,
      name: parsed.data.name,
      address: parsed.data.address,
      phone: parsed.data.phone,
      timezone: "Asia/Jakarta",
    });

    if (error) {
      console.error("[saveStoreProfileAction:insert]", error.code, error.message);
      return {
        error: `Gagal menyimpan profil toko (${error.message}).`,
      };
    }
  }

  revalidatePath("/profil-toko");
  revalidatePath("/aktivasi-lisensi");
  revalidatePath("/pengaturan");
  revalidatePath("/", "layout");
  return { success: "Profil toko berhasil disimpan." };
}
