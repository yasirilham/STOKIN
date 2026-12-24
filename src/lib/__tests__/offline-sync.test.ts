import { describe, expect, it } from "vitest";
import type {
  CachedOfflineProduct,
  OfflineStockMovement,
} from "@/lib/offline/db";
import {
  computeStockEstimateDiffs,
  sortSyncQueueFifo,
} from "@/lib/offline/sync";

const SAMPLE_PRODUCTS: CachedOfflineProduct[] = [
  {
    id: "prod-1",
    store_id: "store-1",
    name: "Gula Pasir",
    sku: "GL-1",
    unit: "kg",
    stock: 10,
    min_stock: 2,
    updated_at: "2026-12-24T00:00:00.000Z",
  },
];

function makeMovement(
  overrides: Partial<OfflineStockMovement>
): OfflineStockMovement {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    store_id: "store-1",
    product_id: "prod-1",
    product_name: "Gula Pasir",
    unit: "kg",
    movement_type: "in",
    quantity: 1,
    occurred_at: "2026-12-24T01:00:00.000Z",
    notes: null,
    status: "pending",
    error_message: null,
    server_stock_snapshot: 10,
    movement_number: null,
    created_at: "2026-12-24T01:00:00.000Z",
    synced_at: null,
    ...overrides,
  };
}

describe("offline sync helpers (Tahap 5)", () => {
  it("mengurutkan antrean pending/failed secara FIFO dan melewati item synced/conflict", () => {
    const items: OfflineStockMovement[] = [
      makeMovement({
        id: "b",
        created_at: "2026-12-24T02:00:00.000Z",
        status: "pending",
      }),
      makeMovement({
        id: "a",
        created_at: "2026-12-24T01:00:00.000Z",
        status: "failed",
      }),
      makeMovement({
        id: "c",
        created_at: "2026-12-24T00:30:00.000Z",
        status: "synced",
      }),
      makeMovement({
        id: "d",
        created_at: "2026-12-24T00:45:00.000Z",
        status: "conflict",
      }),
    ];

    const ordered = sortSyncQueueFifo(items).map((i) => i.id);
    expect(ordered).toEqual(["a", "b"]);
  });

  it("menghitung perbedaan stok server dan perkiraan stok lokal dengan presisi desimal", () => {
    const items: OfflineStockMovement[] = [
      makeMovement({ id: "1", movement_type: "in", quantity: 2.5, status: "pending" }),
      makeMovement({ id: "2", movement_type: "out", quantity: 4.25, status: "pending" }),
      makeMovement({ id: "3", movement_type: "out", quantity: 5, status: "synced" }),
    ];

    const diffs = computeStockEstimateDiffs(SAMPLE_PRODUCTS, items);
    expect(diffs).toHaveLength(1);
    expect(diffs[0]).toMatchObject({
      productId: "prod-1",
      serverStock: 10,
      pendingDelta: -1.75,
      estimatedLocalStock: 8.25,
      unsyncedCount: 2,
    });
  });
});
