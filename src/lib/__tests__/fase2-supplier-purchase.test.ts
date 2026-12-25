import { describe, expect, it } from "vitest";
import { resolveAccessRedirect } from "@/lib/auth/access";
import {
  validatePurchaseInput,
  validateSupplierInput,
} from "@/lib/validation/fase2";

describe("Fase 2A: validasi supplier, pembelian, dan pembatasan paket Basic", () => {
  it("memblokir akses paket Basic ke rute Fase 2 (/supplier, /pembelian, /pos)", () => {
    expect(resolveAccessRedirect("active", "/supplier", "basic")).toBe(
      "/akses-ditolak?alasan=khusus-pro"
    );
    expect(resolveAccessRedirect("active", "/pembelian", "basic")).toBe(
      "/akses-ditolak?alasan=khusus-pro"
    );
    expect(resolveAccessRedirect("active", "/pos", "basic")).toBe(
      "/akses-ditolak?alasan=khusus-pro"
    );
  });

  it("mengizinkan akses paket Pro ke rute Fase 2", () => {
    expect(resolveAccessRedirect("active", "/supplier", "pro")).toBeNull();
    expect(resolveAccessRedirect("active", "/pembelian", "pro")).toBeNull();
  });

  it("mewajibkan nama dan kontak pada supplier; alamat & catatan opsional", () => {
    expect(
      validateSupplierInput({
        name: "PT Sumber Makmur",
        phone: "",
        address: "",
        notes: "",
      }).ok
    ).toBe(false);

    const okRes = validateSupplierInput({
      name: "PT Sumber Makmur",
      phone: "08123456789",
      address: "",
      notes: "",
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.data).toEqual({
      name: "PT Sumber Makmur",
      phone: "08123456789",
      address: null,
      notes: null,
    });
  });

  it("memvalidasi item pembelian dengan kuantitas desimal dan harga >= 0", () => {
    const res = validatePurchaseInput({
      supplierId: "sup-1",
      purchasedDate: "2026-12-25",
      notes: "Faktur 01",
      items: [{ productId: "prod-1", quantity: "2,5", unitCost: "12000" }],
    });
    expect(res.ok).toBe(true);
    expect(res.data?.items[0]).toEqual({
      productId: "prod-1",
      quantity: 2.5,
      unitCost: 12000,
    });
  });
});
