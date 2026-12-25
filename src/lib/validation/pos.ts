import type { ValidationResult } from "@/lib/validation/auth";
import { parseNonNegativeQuantity } from "@/lib/validation/product";

export interface PosItemInput {
  productId: string;
  productName: string;
  unit: string;
  quantity: string;
  unitPrice: string;
}

export interface ValidatedPosItem {
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface ValidatedPosSale {
  items: ValidatedPosItem[];
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  paymentMethod: string;
  notes: string | null;
}

export function validatePosSaleInput(input: {
  items: PosItemInput[];
  paidAmount: string;
  paymentMethod: string;
  notes: string;
}): ValidationResult<ValidatedPosSale> {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, error: "Keranjang POS masih kosong." };
  }

  const validatedItems: ValidatedPosItem[] = [];
  let totalAmount = 0;

  for (let i = 0; i < input.items.length; i++) {
    const item = input.items[i];
    const productId = item.productId.trim();
    if (!productId) {
      return { ok: false, error: `Produk pada baris ke-${i + 1} tidak valid.` };
    }

    const qtyRes = parseNonNegativeQuantity(
      item.quantity,
      `Jumlah ${item.productName || `baris ${i + 1}`}`,
      false
    );
    if (!qtyRes.ok || qtyRes.data === undefined || qtyRes.data <= 0) {
      return {
        ok: false,
        error: qtyRes.error ?? `Jumlah harus lebih besar dari 0.`,
      };
    }

    const rawPrice = item.unitPrice.trim().replace(",", ".");
    const price = Number(rawPrice);
    if (!rawPrice || !Number.isFinite(price) || price < 0) {
      return {
        ok: false,
        error: `Harga jual ${item.productName || `baris ${i + 1}`} tidak valid.`,
      };
    }

    const roundedPrice = Math.round(price * 100) / 100;
    const subtotal = Math.round(qtyRes.data * roundedPrice * 100) / 100;
    totalAmount = Math.round((totalAmount + subtotal) * 100) / 100;

    validatedItems.push({
      productId,
      productName: item.productName.trim() || "Produk",
      unit: item.unit.trim() || "pcs",
      quantity: qtyRes.data,
      unitPrice: roundedPrice,
      subtotal,
    });
  }

  const rawPaid = input.paidAmount.trim().replace(",", ".");
  const paid = Number(rawPaid);
  if (!rawPaid || !Number.isFinite(paid) || paid < 0) {
    return { ok: false, error: "Nominal pembayaran tidak valid." };
  }

  const paidAmount = Math.round(paid * 100) / 100;
  if (paidAmount < totalAmount) {
    return { ok: false, error: "Pembayaran kurang dari total belanja." };
  }

  const changeAmount = Math.round((paidAmount - totalAmount) * 100) / 100;
  const paymentMethod = input.paymentMethod.trim() || "cash";
  const notes = input.notes.trim();

  return {
    ok: true,
    data: {
      items: validatedItems,
      totalAmount,
      paidAmount,
      changeAmount,
      paymentMethod,
      notes: notes.length > 0 ? notes : null,
    },
  };
}

export function validateSaleReturnInput(input: {
  parentSaleId: string;
  reason: string;
}): ValidationResult<{ parentSaleId: string; reason: string }> {
  const parentSaleId = input.parentSaleId.trim();
  if (!parentSaleId) {
    return { ok: false, error: "ID transaksi asal wajib diisi." };
  }

  const reason = input.reason.trim();
  if (reason.length < 3) {
    return {
      ok: false,
      error: "Alasan pembatalan/retur wajib diisi (minimal 3 karakter).",
    };
  }

  return {
    ok: true,
    data: { parentSaleId, reason },
  };
}

export function summarizeSalesReport(
  rows: Array<{
    sale_type: "sale" | "return";
    status: "completed" | "cancelled";
    total_amount: number;
  }>
): {
  completedSalesCount: number;
  cancelledSalesCount: number;
  returnsCount: number;
  netSalesAmount: number;
  returnsAmount: number;
} {
  let completedSalesCount = 0;
  let cancelledSalesCount = 0;
  let returnsCount = 0;
  let netSalesAmount = 0;
  let returnsAmount = 0;

  for (const row of rows) {
    const amount = Number(row.total_amount) || 0;
    if (row.sale_type === "sale") {
      if (row.status === "completed") {
        completedSalesCount += 1;
        netSalesAmount += amount;
      } else {
        cancelledSalesCount += 1;
      }
    } else if (row.sale_type === "return") {
      returnsCount += 1;
      returnsAmount += amount;
    }
  }

  return {
    completedSalesCount,
    cancelledSalesCount,
    returnsCount,
    netSalesAmount: Math.round(netSalesAmount * 100) / 100,
    returnsAmount: Math.round(returnsAmount * 100) / 100,
  };
}
