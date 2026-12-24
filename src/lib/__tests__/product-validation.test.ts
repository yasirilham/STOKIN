import { describe, expect, it } from "vitest";
import {
  formatQuantity,
  parseNonNegativeQuantity,
  validateCategoryName,
  validateProductInput,
} from "@/lib/validation/product";

describe("validasi kategori dan produk (Tahap 3)", () => {
  it("mendukung kuantitas desimal koma dan titik hingga 3 angka di belakang koma", () => {
    expect(parseNonNegativeQuantity("0,5", "Stok awal")).toEqual({
      ok: true,
      data: 0.5,
    });
    expect(parseNonNegativeQuantity("1.255", "Stok awal")).toEqual({
      ok: true,
      data: 1.255,
    });
  });

  it("menolak angka negatif dan lebih dari 3 angka desimal", () => {
    expect(parseNonNegativeQuantity("-1", "Stok awal").ok).toBe(false);
    expect(parseNonNegativeQuantity("1.2345", "Stok awal").ok).toBe(false);
  });

  it("memvalidasi nama kategori minimal 2 karakter", () => {
    expect(validateCategoryName("A").ok).toBe(false);
    expect(validateCategoryName(" Sembako ").data).toBe("Sembako");
  });

  it("memvalidasi input produk lengkap termasuk stok awal dan harga opsional", () => {
    const res = validateProductInput({
      name: "Gula Pasir",
      sku: "GL-01",
      categoryId: "cat-1",
      unit: "kg",
      sellingPrice: "",
      minStock: "2,5",
      initialStock: "10,25",
      isCreate: true,
    });
    expect(res.ok).toBe(true);
    expect(res.data).toEqual({
      name: "Gula Pasir",
      sku: "GL-01",
      categoryId: "cat-1",
      unit: "kg",
      sellingPrice: null,
      minStock: 2.5,
      initialStock: 10.25,
    });
  });

  it("memformat kuantitas desimal sesuai lokal Indonesia", () => {
    expect(formatQuantity(1.5)).toBe("1,5");
    expect(formatQuantity(10)).toBe("10");
  });
});
