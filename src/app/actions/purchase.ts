"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { isProPlan } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  validatePurchaseInput,
  type PurchaseItemInput,
} from "@/lib/validation/fase2";
import type { ActionState } from "@/app/actions/auth";

export async function createPurchaseAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getAccountContext();
  if (!ctx.configured) {
    return { error: "Koneksi Supabase belum dikonfigurasi." };
  }
  if (!ctx.store || !isProPlan(ctx.status, ctx.license?.plan)) {
    return { error: "Fitur Pembelian hanya tersedia untuk Paket Pro aktif." };
  }

  let rawItems: PurchaseItemInput[] = [];
  try {
    rawItems = JSON.parse(String(formData.get("itemsJson") ?? "[]"));
  } catch {
    return { error: "Format daftar barang pembelian tidak valid." };
  }

  const parsed = validatePurchaseInput({
    supplierId: String(formData.get("supplierId") ?? ""),
    purchasedDate: String(formData.get("purchasedDate") ?? ""),
    notes: String(formData.get("notes") ?? ""),
    items: rawItems,
  });

  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("record_purchase", {
    p_purchase_id: randomUUID(),
    p_supplier_id: parsed.data.supplierId,
    p_purchased_at: parsed.data.purchasedAtIso,
    p_notes: parsed.data.notes,
    p_items: parsed.data.items,
  });

  if (error) {
    return { error: error.message || "Gagal menyimpan transaksi pembelian." };
  }

  revalidatePath("/pembelian");
  revalidatePath("/produk");
  revalidatePath("/dashboard");
  revalidatePath("/riwayat-stok");
  revalidatePath("/stok-minimum");
  revalidatePath("/laporan");

  const purchaseNumber =
    (data as { purchase_number?: string } | null)?.purchase_number ?? "";
  return {
    success: `Pembelian berhasil disimpan dan stok otomatis bertambah${purchaseNumber ? ` (${purchaseNumber})` : ""}.`,
  };
}
