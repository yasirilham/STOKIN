import type { ValidationResult } from "@/lib/validation/auth";
import { parseNonNegativeQuantity } from "@/lib/validation/product";
import { parseJakartaDateInput } from "@/lib/validation/stock";

export interface SupplierInputPayload {
  name: string;
  phone: string;
  address: string | null;
  notes: string | null;
}

export interface PurchaseItemInput {
  productId: string;
  quantity: string;
  unitCost: string;
}

export interface ValidatedPurchaseItem {
  productId: string;
  quantity: number;
  unitCost: number;
}

export function validateSupplierInput(input: {
  name: string;
  phone: string;
  address: string;
  notes: string;
}): ValidationResult<SupplierInputPayload> {
  const name = input.name.trim();
  if (name.length < 2) {
    return { ok: false, error: "Nama supplier minimal 2 karakter." };
  }
  if (name.length > 120) {
    return { ok: false, error: "Nama supplier maksimal 120 karakter." };
  }

  const phone = input.phone.trim();
  if (phone.length < 6) {
    return { ok: false, error: "Kontak/telepon supplier wajib diisi (minimal 6 karakter)." };
  }
  if (phone.length > 40) {
    return { ok: false, error: "Kontak supplier maksimal 40 karakter." };
  }

  const address = input.address.trim();
  const notes = input.notes.trim();

  return {
    ok: true,
    data: {
      name,
      phone,
      address: address.length > 0 ? address : null,
      notes: notes.length > 0 ? notes : null,
    },
  };
}

export function validatePurchaseInput(input: {
  supplierId: string;
  purchasedDate: string;
  notes: string;
  items: PurchaseItemInput[];
}): ValidationResult<{
  supplierId: string;
  purchasedAtIso: string;
  notes: string | null;
  items: ValidatedPurchaseItem[];
}> {
  const supplierId = input.supplierId.trim();
  if (!supplierId) {
    return { ok: false, error: "Supplier wajib dipilih." };
  }

  const dateRes = parseJakartaDateInput(input.purchasedDate);
  if (!dateRes.ok || !dateRes.data) {
    return { ok: false, error: dateRes.error };
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, error: "Minimal harus ada 1 barang dalam pembelian." };
  }

  const validatedItems: ValidatedPurchaseItem[] = [];
  for (let i = 0; i < input.items.length; i++) {
    const item = input.items[i];
    const productId = item.productId.trim();
    if (!productId) {
      return { ok: false, error: `Produk pada baris ke-${i + 1} wajib dipilih.` };
    }

    const qtyRes = parseNonNegativeQuantity(
      item.quantity,
      `Jumlah baris ke-${i + 1}`,
      false
    );
    if (!qtyRes.ok || qtyRes.data === undefined || qtyRes.data <= 0) {
      return {
        ok: false,
        error: qtyRes.error ?? `Jumlah baris ke-${i + 1} harus > 0.`,
      };
    }

    const rawCost = item.unitCost.trim().replace(",", ".");
    if (!rawCost) {
      return {
        ok: false,
        error: `Harga beli baris ke-${i + 1} wajib diisi.`,
      };
    }
    const cost = Number(rawCost);
    if (!Number.isFinite(cost) || cost < 0) {
      return {
        ok: false,
        error: `Harga beli baris ke-${i + 1} tidak boleh negatif.`,
      };
    }

    validatedItems.push({
      productId,
      quantity: qtyRes.data,
      unitCost: Math.round(cost * 100) / 100,
    });
  }

  const notes = input.notes.trim();

  return {
    ok: true,
    data: {
      supplierId,
      purchasedAtIso: dateRes.data,
      notes: notes.length > 0 ? notes : null,
      items: validatedItems,
    },
  };
}
