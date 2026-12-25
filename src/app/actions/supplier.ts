"use server";

import { revalidatePath } from "next/cache";
import { isProPlan } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validateSupplierInput } from "@/lib/validation/fase2";
import type { ActionState } from "@/app/actions/auth";

export async function createSupplierAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getAccountContext();
  if (!ctx.configured) {
    return { error: "Koneksi Supabase belum dikonfigurasi." };
  }
  if (!ctx.store || !isProPlan(ctx.status, ctx.license?.plan)) {
    return { error: "Fitur Supplier hanya tersedia untuk Paket Pro aktif." };
  }

  const parsed = validateSupplierInput({
    name: String(formData.get("name") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    address: String(formData.get("address") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });

  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("suppliers").insert({
    store_id: ctx.store.id,
    name: parsed.data.name,
    phone: parsed.data.phone,
    address: parsed.data.address,
    notes: parsed.data.notes,
    is_active: true,
  });

  if (error) {
    return { error: "Gagal menambahkan supplier." };
  }

  revalidatePath("/supplier");
  revalidatePath("/pembelian");
  return { success: `Supplier "${parsed.data.name}" berhasil ditambahkan.` };
}

export async function updateSupplierAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getAccountContext();
  if (!ctx.configured) {
    return { error: "Koneksi Supabase belum dikonfigurasi." };
  }
  if (!ctx.store || !isProPlan(ctx.status, ctx.license?.plan)) {
    return { error: "Fitur Supplier hanya tersedia untuk Paket Pro aktif." };
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) {
    return { error: "ID supplier tidak valid." };
  }

  const parsed = validateSupplierInput({
    name: String(formData.get("name") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    address: String(formData.get("address") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });

  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("suppliers")
    .update({
      name: parsed.data.name,
      phone: parsed.data.phone,
      address: parsed.data.address,
      notes: parsed.data.notes,
    })
    .eq("id", id)
    .eq("store_id", ctx.store.id);

  if (error) {
    return { error: "Gagal memperbarui data supplier." };
  }

  revalidatePath("/supplier");
  revalidatePath("/pembelian");
  return { success: "Data supplier berhasil diperbarui." };
}

export async function toggleSupplierStatusAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getAccountContext();
  if (!ctx.configured) {
    return { error: "Koneksi Supabase belum dikonfigurasi." };
  }
  if (!ctx.store || !isProPlan(ctx.status, ctx.license?.plan)) {
    return { error: "Fitur Supplier hanya tersedia untuk Paket Pro aktif." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const nextActive = formData.get("nextActive") === "true";

  if (!id) {
    return { error: "ID supplier tidak valid." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("suppliers")
    .update({ is_active: nextActive })
    .eq("id", id)
    .eq("store_id", ctx.store.id);

  if (error) {
    return { error: "Gagal mengubah status supplier." };
  }

  revalidatePath("/supplier");
  revalidatePath("/pembelian");
  return {
    success: nextActive
      ? "Supplier diaktifkan kembali."
      : "Supplier berhasil dinonaktifkan.",
  };
}
