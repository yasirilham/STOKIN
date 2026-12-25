import { describe, expect, it } from "vitest";
import { resolveAccessRedirect } from "@/lib/auth/access";
import {
  summarizeSalesReport,
  validateSaleReturnInput,
} from "@/lib/validation/pos";

describe("Fase 2C: laporan penjualan, retur, dan proteksi Basic", () => {
  it("memblokir paket Basic mengakses /laporan-penjualan", () => {
    expect(resolveAccessRedirect("active", "/laporan-penjualan", "basic")).toBe(
      "/akses-ditolak?alasan=khusus-pro"
    );
    expect(
      resolveAccessRedirect("active", "/laporan-penjualan", "pro")
    ).toBeNull();
  });

  it("mewajibkan alasan retur minimal 3 karakter", () => {
    expect(
      validateSaleReturnInput({ parentSaleId: "sale-1", reason: "  " }).ok
    ).toBe(false);
    expect(
      validateSaleReturnInput({
        parentSaleId: "sale-1",
        reason: "Barang rusak saat dibuka",
      }).ok
    ).toBe(true);
  });

  it("menghitung ringkasan penjualan bersih dan total retur dengan tepat", () => {
    const summary = summarizeSalesReport([
      { sale_type: "sale", status: "completed", total_amount: 50000 },
      { sale_type: "sale", status: "completed", total_amount: 25000 },
      { sale_type: "sale", status: "cancelled", total_amount: 15000 },
      { sale_type: "return", status: "completed", total_amount: 15000 },
    ]);

    expect(summary).toEqual({
      completedSalesCount: 2,
      cancelledSalesCount: 1,
      returnsCount: 1,
      netSalesAmount: 75000,
      returnsAmount: 15000,
    });
  });
});
