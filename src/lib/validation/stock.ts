import type { ValidationResult } from "@/lib/validation/auth";
import { parseNonNegativeQuantity } from "@/lib/validation/product";

export interface StockInOutPayload {
  productId: string;
  movementType: "in" | "out";
  quantity: number;
  occurredAtIso: string;
  notes: string | null;
}

/**
 * Mengubah tanggal input YYYY-MM-DD menjadi timestamp ISO dengan offset Asia/Jakarta (+07:00).
 */
export function parseJakartaDateInput(rawDate: string): ValidationResult<string> {
  const trimmed = rawDate.trim();
  if (!trimmed) {
    return { ok: true, data: new Date().toISOString() };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { ok: false, error: "Format tanggal tidak valid." };
  }

  const now = new Date();
  const jakartaTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now);

  const isoCandidate = `${trimmed}T${jakartaTime}+07:00`;
  const parsed = new Date(isoCandidate);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, error: "Tanggal transaksi tidak valid." };
  }

  return { ok: true, data: parsed.toISOString() };
}

export function getTodayJakartaDateString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function validateStockInOutInput(input: {
  productId: string;
  movementType: "in" | "out";
  quantity: string;
  occurredDate: string;
  notes: string;
}): ValidationResult<StockInOutPayload> {
  const productId = input.productId.trim();
  if (!productId) {
    return { ok: false, error: "Produk wajib dipilih." };
  }

  const qtyRes = parseNonNegativeQuantity(input.quantity, "Jumlah", false);
  if (!qtyRes.ok || qtyRes.data === undefined) {
    return { ok: false, error: qtyRes.error };
  }

  if (qtyRes.data <= 0) {
    return { ok: false, error: "Jumlah harus lebih besar dari 0." };
  }

  const dateRes = parseJakartaDateInput(input.occurredDate);
  if (!dateRes.ok || !dateRes.data) {
    return { ok: false, error: dateRes.error };
  }

  const notes = input.notes.trim();

  return {
    ok: true,
    data: {
      productId,
      movementType: input.movementType,
      quantity: qtyRes.data,
      occurredAtIso: dateRes.data,
      notes: notes.length > 0 ? notes : null,
    },
  };
}

/**
 * Menentukan apakah stok produk berada pada atau di bawah stok minimum (F-MIN-02).
 */
export function isLowStock(stock: number, minStock: number): boolean {
  return Number(stock) <= Number(minStock);
}

export function formatJakartaDateTime(isoString: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoString));
}
