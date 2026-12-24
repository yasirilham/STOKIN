"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validateProductInput } from "@/lib/validation/product";
import type { ActionState } from "@/app/actions/auth";

export async function createProductAction(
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

  const parsed = validateProductInput({
    name: String(formData.get("name") ?? ""),
    sku: String(formData.get("sku") ?? ""),
    categoryId: String(formData.get("categoryId") ?? ""),
    unit: String(formData.get("unit") ?? ""),
    sellingPrice: String(formData.get("sellingPrice") ?? ""),
    minStock: String(formData.get("minStock") ?? ""),
    initialStock: String(formData.get("initialStock") ?? ""),
    isCreate: true,
  });

  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const isActive = formData.get("isActive") === "on";
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc("create_product_with_initial_stock", {
    p_category_id: parsed.data.categoryId,
    p_name: parsed.data.name,
    p_sku: parsed.data.sku,
    p_unit: parsed.data.unit,
    p_selling_price: parsed.data.sellingPrice,
    p_initial_stock: parsed.data.initialStock,
    p_min_stock: parsed.data.minStock,
    p_is_active: isActive,
    p_initial_movement_id: randomUUID(),
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "Kode/SKU sudah digunakan oleh produk lain di toko ini." };
    }
    return {
      error: error.message || "Gagal menambahkan produk.",
    };
  }

  revalidatePath("/produk");
  return { success: `Produk "${parsed.data.name}" berhasil ditambahkan.` };
}

export async function updateProductAction(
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
    return { error: "ID produk tidak valid." };
  }

  const parsed = validateProductInput({
    name: String(formData.get("name") ?? ""),
    sku: String(formData.get("sku") ?? ""),
    categoryId: String(formData.get("categoryId") ?? ""),
    unit: String(formData.get("unit") ?? ""),
    sellingPrice: String(formData.get("sellingPrice") ?? ""),
    minStock: String(formData.get("minStock") ?? ""),
    isCreate: false,
  });

  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const isActive = formData.get("isActive") === "on";
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("products")
    .update({
      name: parsed.data.name,
      sku: parsed.data.sku,
      category_id: parsed.data.categoryId,
      unit: parsed.data.unit,
      selling_price: parsed.data.sellingPrice,
      min_stock: parsed.data.minStock,
      is_active: isActive,
    })
    .eq("id", id)
    .eq("store_id", ctx.store.id);

  if (error) {
    if (error.code === "23505") {
      return { error: "Kode/SKU sudah digunakan oleh produk lain di toko ini." };
    }
    return { error: "Gagal memperbarui produk." };
  }

  revalidatePath("/produk");
  return { success: "Data produk berhasil diperbarui." };
}

export async function archiveOrDeleteProductAction(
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
    return { error: "ID produk tidak valid." };
  }

  const supabase = await createSupabaseServerClient();

  const { count } = await supabase
    .from("stock_movements")
    .select("id", { count: "exact", head: true })
    .eq("store_id", ctx.store.id)
    .eq("product_id", id);

  if ((count ?? 0) > 0) {
    const { error } = await supabase
      .from("products")
      .update({ is_archived: true, is_active: false })
      .eq("id", id)
      .eq("store_id", ctx.store.id);

    if (error) {
      return { error: "Gagal mengarsipkan produk." };
    }

    revalidatePath("/produk");
    return {
      success:
        "Produk memiliki riwayat mutasi stok sehingga diarsipkan, bukan dihapus permanen.",
    };
  }

  const { error } = await supabase
    .from("products")
    .delete()
    .eq("id", id)
    .eq("store_id", ctx.store.id);

  if (error) {
    return { error: "Gagal menghapus produk." };
  }

  revalidatePath("/produk");
  return { success: "Produk berhasil dihapus." };
}
