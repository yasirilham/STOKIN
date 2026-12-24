"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validateStockInOutInput } from "@/lib/validation/stock";
import type { ActionState } from "@/app/actions/auth";

function revalidateStockPaths() {
  revalidatePath("/dashboard");
  revalidatePath("/produk");
  revalidatePath("/stok-masuk");
  revalidatePath("/stok-keluar");
  revalidatePath("/riwayat-stok");
  revalidatePath("/stok-minimum");
  revalidatePath("/laporan");
  revalidatePath("/");
}

export async function recordStockInOutAction(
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

  const rawType = String(formData.get("movementType") ?? "");
  if (rawType !== "in" && rawType !== "out") {
    return { error: "Jenis mutasi tidak valid." };
  }

  const parsed = validateStockInOutInput({
    productId: String(formData.get("productId") ?? ""),
    movementType: rawType,
    quantity: String(formData.get("quantity") ?? ""),
    occurredDate: String(formData.get("occurredDate") ?? ""),
    notes: String(formData.get("notes") ?? ""),
  });

  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("record_stock_movement", {
    p_movement_id: randomUUID(),
    p_product_id: parsed.data.productId,
    p_movement_type: parsed.data.movementType,
    p_quantity: parsed.data.quantity,
    p_occurred_at: parsed.data.occurredAtIso,
    p_notes: parsed.data.notes,
  });

  if (error) {
    return { error: error.message || "Gagal mencatat mutasi stok." };
  }

  revalidateStockPaths();
  const movementNumber =
    (data as { movement_number?: string } | null)?.movement_number ?? "";
  return {
    success: `Mutasi ${rawType === "in" ? "stok masuk" : "stok keluar"} berhasil dicatat${movementNumber ? ` (${movementNumber})` : ""}.`,
  };
}
