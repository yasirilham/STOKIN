import { describe, expect, it } from "vitest";
import { sortPosQueueFifo, type OfflinePosSale } from "@/lib/offline/pos-db";
import { buildEscPosBytes, buildReceiptPlainText } from "@/lib/pos/receipt";
import { validatePosSaleInput } from "@/lib/validation/pos";

describe("Fase 2B: validasi POS, struk thermal, dan antrean POS offline", () => {
  it("menghitung total, kembalian, dan menolak pembayaran kurang", () => {
    const underpaid = validatePosSaleInput({
      items: [
        {
          productId: "p1",
          productName: "Beras",
          unit: "kg",
          quantity: "2",
          unitPrice: "15000",
        },
      ],
      paidAmount: "25000",
      paymentMethod: "cash",
      notes: "",
    });
    expect(underpaid.ok).toBe(false);

    const okSale = validatePosSaleInput({
      items: [
        {
          productId: "p1",
          productName: "Beras",
          unit: "kg",
          quantity: "1,5",
          unitPrice: "14000",
        },
      ],
      paidAmount: "25000",
      paymentMethod: "cash",
      notes: "",
    });
    expect(okSale.ok).toBe(true);
    expect(okSale.data?.totalAmount).toBe(21000);
    expect(okSale.data?.changeAmount).toBe(4000);
  });

  it("menghasilkan teks struk dan byte ESC/POS dengan identitas toko & total", () => {
    const receipt = {
      storeName: "Toko Saputra",
      storeAddress: "Kota Tegal",
      storePhone: "08123456789",
      saleNumber: "POS-20261225-0001",
      soldAt: "2026-12-25T04:00:00.000Z",
      totalAmount: 21000,
      paidAmount: 25000,
      changeAmount: 4000,
      paymentMethod: "cash",
      items: [
        {
          productName: "Beras",
          quantity: 1.5,
          unit: "kg",
          unitPrice: 14000,
          subtotal: 21000,
        },
      ],
    };

    const text = buildReceiptPlainText(receipt, 58);
    expect(text).toContain("TOKO SAPUTRA");
    expect(text).toContain("POS-20261225-0001");
    expect(text).toContain("TOTAL");

    const bytes = buildEscPosBytes(receipt, 58);
    expect(bytes[0]).toBe(0x1b);
    expect(bytes[1]).toBe(0x40);
  });

  it("mengurutkan antrean POS offline secara FIFO dan melewati item synced/conflict", () => {
    const makeSale = (
      id: string,
      createdAt: string,
      status: OfflinePosSale["status"]
    ): OfflinePosSale => ({
      id,
      store_id: "s1",
      items: [],
      total_amount: 10000,
      paid_amount: 10000,
      change_amount: 0,
      payment_method: "cash",
      notes: null,
      sold_at: createdAt,
      status,
      sale_number: null,
      error_message: null,
      created_at: createdAt,
      synced_at: null,
    });

    const ordered = sortPosQueueFifo([
      makeSale("2", "2026-12-25T02:00:00Z", "pending"),
      makeSale("1", "2026-12-25T01:00:00Z", "failed"),
      makeSale("3", "2026-12-25T00:30:00Z", "synced"),
      makeSale("4", "2026-12-25T00:45:00Z", "conflict"),
    ]).map((s) => s.id);

    expect(ordered).toEqual(["1", "2"]);
  });
});
