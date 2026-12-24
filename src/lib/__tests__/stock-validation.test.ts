import { describe, expect, it } from "vitest";
import { isLowStock, validateStockInOutInput } from "@/lib/validation/stock";

describe("validasi mutasi stok & stok minimum", () => {
  it("menerima stok masuk/keluar desimal dan menolak jumlah <= 0", () => {
    const okRes = validateStockInOutInput({
      productId: "prod-1",
      movementType: "in",
      quantity: "1,5",
      occurredDate: "2026-12-23",
      notes: "Kulakan",
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.data?.quantity).toBe(1.5);

    const zeroRes = validateStockInOutInput({
      productId: "prod-1",
      movementType: "out",
      quantity: "0",
      occurredDate: "2026-12-23",
      notes: "",
    });
    expect(zeroRes.ok).toBe(false);
  });

  it("mendeteksi stok minimum tepat pada batas (AC-09)", () => {
    expect(isLowStock(5, 5)).toBe(true);
    expect(isLowStock(4.999, 5)).toBe(true);
    expect(isLowStock(5.001, 5)).toBe(false);
  });
});
