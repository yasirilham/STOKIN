import type {
  CachedOfflineProduct,
  OfflineStockMovement,
} from "@/lib/offline/db";

export interface StockEstimateDiff {
  productId: string;
  productName: string;
  unit: string;
  serverStock: number;
  pendingDelta: number;
  estimatedLocalStock: number;
  unsyncedCount: number;
}

/**
 * Mengurutkan antrean yang siap dikirim secara FIFO (F-OFF-05).
 */
export function sortSyncQueueFifo(
  items: OfflineStockMovement[]
): OfflineStockMovement[] {
  return [...items]
    .filter((item) => item.status === "pending" || item.status === "failed")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/**
 * Menghitung perbedaan stok server dan perkiraan stok lokal berdasarkan antrean belum tersinkron (F-OFF-04).
 */
export function computeStockEstimateDiffs(
  products: CachedOfflineProduct[],
  movements: OfflineStockMovement[]
): StockEstimateDiff[] {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const deltaMap = new Map<
    string,
    { delta: number; count: number; name: string; unit: string }
  >();

  for (const mov of movements) {
    if (mov.status === "synced") continue;
    const current = deltaMap.get(mov.product_id) ?? {
      delta: 0,
      count: 0,
      name: mov.product_name,
      unit: mov.unit,
    };
    const signed = mov.movement_type === "in" ? mov.quantity : -mov.quantity;
    current.delta = Math.round((current.delta + signed) * 1000) / 1000;
    current.count += 1;
    deltaMap.set(mov.product_id, current);
  }

  const diffs: StockEstimateDiff[] = [];
  for (const [productId, info] of deltaMap.entries()) {
    const prod = productMap.get(productId);
    const serverStock = prod ? Number(prod.stock) : 0;
    diffs.push({
      productId,
      productName: prod?.name ?? info.name,
      unit: prod?.unit ?? info.unit,
      serverStock,
      pendingDelta: info.delta,
      estimatedLocalStock: Math.round((serverStock + info.delta) * 1000) / 1000,
      unsyncedCount: info.count,
    });
  }

  return diffs.sort((a, b) => a.productName.localeCompare(b.productName, "id"));
}

export interface SyncApiResponse {
  status: "synced" | "conflict" | "error";
  duplicate?: boolean;
  movementNumber?: string;
  stockAfter?: number;
  serverStock?: number;
  message: string;
}
