import type { ValidationResult } from "@/lib/validation/auth";

const DECIMAL_3_REGEX = /^-?\d+(?:\.\d{1,3})?$/;
const PRICE_2_REGEX = /^\d+(?:\.\d{1,2})?$/;

/**
 * Mengurai angka desimal dengan dukungan koma (0,5) maupun titik (0.5),
 * dibatasi maksimal 3 angka di belakang koma sesuai numeric(12,3).
 */
export function parseNonNegativeQuantity(
  raw: string,
  fieldLabel: string,
  allowEmptyZero = false
): ValidationResult<number> {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) {
    if (allowEmptyZero) {
      return { ok: true, data: 0 };
    }
    return { ok: false, error: `${fieldLabel} wajib diisi.` };
  }

  if (!DECIMAL_3_REGEX.test(normalized)) {
    return {
      ok: false,
      error: `${fieldLabel} harus berupa angka dengan maksimal 3 angka desimal.`,
    };
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, error: `${fieldLabel} tidak boleh negatif.` };
  }

  if (num > 999999999.999) {
    return { ok: false, error: `${fieldLabel} melebihi batas maksimum.` };
  }

  return { ok: true, data: Math.round(num * 1000) / 1000 };
}

export function parseOptionalPrice(
  raw: string
): ValidationResult<number | null> {
  const normalized = raw.trim().replace(",", ".");
  if (!normalized) {
    return { ok: true, data: null };
  }

  if (!PRICE_2_REGEX.test(normalized)) {
    return {
      ok: false,
      error: "Harga jual harus berupa angka positif (maksimal 2 desimal).",
    };
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, error: "Harga jual tidak boleh negatif." };
  }

  return { ok: true, data: Math.round(num * 100) / 100 };
}

export function validateCategoryName(raw: string): ValidationResult<string> {
  const name = raw.trim();
  if (name.length < 2) {
    return { ok: false, error: "Nama kategori minimal 2 karakter." };
  }
  if (name.length > 80) {
    return { ok: false, error: "Nama kategori maksimal 80 karakter." };
  }
  return { ok: true, data: name };
}

export function validateProductInput(input: {
  name: string;
  sku: string;
  categoryId: string;
  unit: string;
  sellingPrice: string;
  minStock: string;
  initialStock?: string;
  isCreate?: boolean;
}): ValidationResult<{
  name: string;
  sku: string | null;
  categoryId: string;
  unit: string;
  sellingPrice: number | null;
  minStock: number;
  initialStock: number;
}> {
  const name = input.name.trim();
  if (name.length < 2) {
    return { ok: false, error: "Nama produk minimal 2 karakter." };
  }
  if (name.length > 150) {
    return { ok: false, error: "Nama produk maksimal 150 karakter." };
  }

  const categoryId = input.categoryId.trim();
  if (!categoryId) {
    return { ok: false, error: "Kategori produk wajib dipilih." };
  }

  const unit = input.unit.trim();
  if (!unit) {
    return { ok: false, error: "Satuan produk wajib diisi." };
  }
  if (unit.length > 30) {
    return { ok: false, error: "Satuan produk maksimal 30 karakter." };
  }

  const sku = input.sku.trim();
  if (sku.length > 64) {
    return { ok: false, error: "Kode/SKU maksimal 64 karakter." };
  }

  const priceRes = parseOptionalPrice(input.sellingPrice);
  if (!priceRes.ok) {
    return { ok: false, error: priceRes.error };
  }

  const minStockRes = parseNonNegativeQuantity(
    input.minStock,
    "Stok minimum",
    true
  );
  if (!minStockRes.ok || minStockRes.data === undefined) {
    return { ok: false, error: minStockRes.error };
  }

  let initialStock = 0;
  if (input.isCreate) {
    const initRes = parseNonNegativeQuantity(
      input.initialStock ?? "",
      "Stok awal",
      true
    );
    if (!initRes.ok || initRes.data === undefined) {
      return { ok: false, error: initRes.error };
    }
    initialStock = initRes.data;
  }

  return {
    ok: true,
    data: {
      name,
      sku: sku.length > 0 ? sku : null,
      categoryId,
      unit,
      sellingPrice: priceRes.data ?? null,
      minStock: minStockRes.data,
      initialStock,
    },
  };
}

export function formatQuantity(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(value);
}

export function formatRupiah(value: number | null): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}
