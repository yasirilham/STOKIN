"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { isProPlan } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validateSaleReturnInput } from "@/lib/validation/pos";
import type { ActionState } from "@/app/actions/auth";

export async function recordSaleReturnAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const ctx = await getAccountContext();
  if (!ctx.configured) {
    return { error: "Koneksi Supabase belum dikonfigurasi." };
  }
  if (!ctx.store || !isProPlan(ctx.status, ctx.license?.plan)) {
    return { error: "Fitur retur penjualan hanya tersedia untuk Paket Pro aktif." };
  }

  const parsed = validateSaleReturnInput({
    parentSaleId: String(formData.get("parentSaleId") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  });

  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("record_sale_return", {
    p_return_id: randomUUID(),
    p_parent_sale_id: parsed.data.parentSaleId,
    p_returned_at: new Date().toISOString(),
    p_notes: parsed.data.reason,
  });

  if (error) {
    return { error: error.message || "Gagal memproses pembatalan/retur." };
  }

  revalidatePath("/laporan-penjualan");
  revalidatePath("/pos");
  revalidatePath("/dashboard");
  revalidatePath("/produk");
  revalidatePath("/riwayat-stok");
  revalidatePath("/stok-minimum");
  revalidatePath("/laporan");

  const retNumber =
    (data as { sale_number?: string } | null)?.sale_number ?? "";
  return {
    success: `Retur berhasil dicatat dan stok dikembalikan${retNumber ? ` (${retNumber})` : ""}.`,
  };
}
