"use server";

import { revalidatePath } from "next/cache";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validateCategoryName } from "@/lib/validation/product";
import type { ActionState } from "@/app/actions/auth";

export async function createCategoryAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getAccountContext();
  if (!ctx.configured) {
    return { error: "Koneksi Supabase belum dikonfigurasi." };
  }
  if (ctx.status !== "active" || !ctx.store) {
    return { error: "Akses ditolak. Pastikan akun dan lisensi aktif." };
  }

  const parsed = validateCategoryName(String(formData.get("name") ?? ""));
  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("categories").insert({
    store_id: ctx.store.id,
    name: parsed.data,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "Nama kategori tersebut sudah ada di toko Anda." };
    }
    return { error: "Gagal menambahkan kategori." };
  }

  revalidatePath("/kategori");
  revalidatePath("/produk");
  return { success: `Kategori "${parsed.data}" berhasil ditambahkan.` };
}

export async function updateCategoryAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getAccountContext();
  if (!ctx.configured) {
    return { error: "Koneksi Supabase belum dikonfigurasi." };
  }
  if (ctx.status !== "active" || !ctx.store) {
    return { error: "Akses ditolak. Pastikan akun dan lisensi aktif." };
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { error: "ID kategori tidak valid." };
  }

  const parsed = validateCategoryName(String(formData.get("name") ?? ""));
  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("categories")
    .update({ name: parsed.data })
    .eq("id", id)
    .eq("store_id", ctx.store.id);

  if (error) {
    if (error.code === "23505") {
      return { error: "Nama kategori tersebut sudah ada di toko Anda." };
    }
    return { error: "Gagal memperbarui kategori." };
  }

  revalidatePath("/kategori");
  revalidatePath("/produk");
  return { success: "Kategori berhasil diperbarui." };
}

export async function deleteCategoryAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getAccountContext();
  if (!ctx.configured) {
    return { error: "Koneksi Supabase belum dikonfigurasi." };
  }
  if (ctx.status !== "active" || !ctx.store) {
    return { error: "Akses ditolak. Pastikan akun dan lisensi aktif." };
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { error: "ID kategori tidak valid." };
  }

  const supabase = await createSupabaseServerClient();

  const { count } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("store_id", ctx.store.id)
    .eq("category_id", id);

  if ((count ?? 0) > 0) {
    return {
      error:
        "Kategori tidak dapat dihapus karena masih digunakan oleh produk. Ganti kategori produk terlebih dahulu.",
    };
  }

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", id)
    .eq("store_id", ctx.store.id);

  if (error) {
    return { error: "Gagal menghapus kategori." };
  }

  revalidatePath("/kategori");
  revalidatePath("/produk");
  return { success: "Kategori berhasil dihapus." };
}
