"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { isProPlan } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { validatePosSaleInput, type PosItemInput } from "@/lib/validation/pos";

export interface PosActionResult {
  error?: string;
  success?: string;
  sale?: {
    id: string;
    saleNumber: string;
    soldAt: string;
    totalAmount: number;
    paidAmount: number;
    changeAmount: number;
    paymentMethod: string;
    items: Array<{
      productName: string;
      quantity: number;
      unit: string;
      unitPrice: number;
      subtotal: number;
    }>;
  };
}

export async function createPosSaleAction(payload: {
  items: PosItemInput[];
  paidAmount: string;
  paymentMethod: string;
  notes: string;
}): Promise<PosActionResult> {
  const ctx = await getAccountContext();
  if (!ctx.configured) {
    return { error: "Koneksi Supabase belum dikonfigurasi." };
  }
  if (!ctx.store || !isProPlan(ctx.status, ctx.license?.plan)) {
    return { error: "Fitur POS hanya tersedia untuk Paket Pro aktif." };
  }

  const parsed = validatePosSaleInput(payload);
  if (!parsed.ok || !parsed.data) {
    return { error: parsed.error };
  }

  const saleId = randomUUID();
  const soldAt = new Date().toISOString();

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("record_sale", {
    p_sale_id: saleId,
    p_sold_at: soldAt,
    p_paid_amount: parsed.data.paidAmount,
    p_payment_method: parsed.data.paymentMethod,
    p_notes: parsed.data.notes,
    p_items: parsed.data.items.map((it) => ({
      productId: it.productId,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
    })),
  });

  if (error) {
    return { error: error.message || "Gagal menyimpan transaksi penjualan." };
  }

  const result = data as {
    sale_number?: string;
    total_amount?: number;
    paid_amount?: number;
    change_amount?: number;
    sold_at?: string;
  };

  revalidatePath("/pos");
  revalidatePath("/dashboard");
  revalidatePath("/produk");
  revalidatePath("/riwayat-stok");
  revalidatePath("/stok-minimum");
  revalidatePath("/laporan");
  revalidatePath("/laporan-penjualan");

  return {
    success: `Transaksi POS berhasil disimpan (${result.sale_number ?? ""}).`,
    sale: {
      id: saleId,
      saleNumber: result.sale_number ?? "-",
      soldAt: result.sold_at ?? soldAt,
      totalAmount: Number(result.total_amount ?? parsed.data.totalAmount),
      paidAmount: Number(result.paid_amount ?? parsed.data.paidAmount),
      changeAmount: Number(result.change_amount ?? parsed.data.changeAmount),
      paymentMethod: parsed.data.paymentMethod,
      items: parsed.data.items.map((it) => ({
        productName: it.productName,
        quantity: it.quantity,
        unit: it.unit,
        unitPrice: it.unitPrice,
        subtotal: it.subtotal,
      })),
    },
  };
}
