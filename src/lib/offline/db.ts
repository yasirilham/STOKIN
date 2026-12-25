export type OfflineQueueStatus = "pending" | "synced" | "failed" | "conflict";

export interface CachedOfflineProduct {
  id: string;
  store_id: string;
  name: string;
  sku: string | null;
  unit: string;
  stock: number;
  min_stock: number;
  selling_price?: number | null;
  updated_at: string;
}

export interface OfflineStockMovement {
  id: string;
  store_id: string;
  product_id: string;
  product_name: string;
  unit: string;
  movement_type: "in" | "out";
  quantity: number;
  occurred_at: string;
  notes: string | null;
  status: OfflineQueueStatus;
  error_message: string | null;
  server_stock_snapshot: number | null;
  movement_number: string | null;
  created_at: string;
  synced_at: string | null;
}

const DB_NAME = "stokin-offline-db";
const DB_VERSION = 1;
const STORE_PRODUCTS = "cached_products";
const STORE_MOVEMENTS = "offline_movements";

export const OFFLINE_QUEUE_EVENT = "stokin:offline-queue-updated";

function notifyQueueUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OFFLINE_QUEUE_EVENT));
  }
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB tidak didukung di browser ini."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
        const prodStore = db.createObjectStore(STORE_PRODUCTS, { keyPath: "id" });
        prodStore.createIndex("by_store", "store_id", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_MOVEMENTS)) {
        const movStore = db.createObjectStore(STORE_MOVEMENTS, { keyPath: "id" });
        movStore.createIndex("by_store", "store_id", { unique: false });
        movStore.createIndex("by_created", "created_at", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Gagal membuka IndexedDB."));
  });
}

export async function saveCachedProducts(
  storeId: string,
  products: Omit<CachedOfflineProduct, "store_id" | "updated_at">[]
): Promise<void> {
  const db = await openOfflineDb();
  const now = new Date().toISOString();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PRODUCTS, "readwrite");
    const store = tx.objectStore(STORE_PRODUCTS);
    const index = store.index("by_store");
    const cursorReq = index.openCursor(IDBKeyRange.only(storeId));

    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      } else {
        for (const p of products) {
          store.put({
            id: p.id,
            store_id: storeId,
            name: p.name,
            sku: p.sku,
            unit: p.unit,
            stock: Number(p.stock),
            min_stock: Number(p.min_stock),
            selling_price:
              p.selling_price !== undefined && p.selling_price !== null
                ? Number(p.selling_price)
                : null,
            updated_at: now,
          } satisfies CachedOfflineProduct);
        }
      }
    };

    tx.oncomplete = () => {
      db.close();
      notifyQueueUpdated();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Gagal menyimpan cache produk."));
    };
  });
}

export async function getCachedProducts(
  storeId: string
): Promise<CachedOfflineProduct[]> {
  const db = await openOfflineDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PRODUCTS, "readonly");
    const index = tx.objectStore(STORE_PRODUCTS).index("by_store");
    const req = index.getAll(IDBKeyRange.only(storeId));

    req.onsuccess = () => {
      const items = (req.result as CachedOfflineProduct[]) ?? [];
      items.sort((a, b) => a.name.localeCompare(b.name, "id"));
      db.close();
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Gagal membaca cache produk."));
    };
  });
}

export async function enqueueOfflineMovement(
  item: OfflineStockMovement
): Promise<void> {
  const db = await openOfflineDb();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MOVEMENTS, "readwrite");
    tx.objectStore(STORE_MOVEMENTS).put(item);
    tx.oncomplete = () => {
      db.close();
      notifyQueueUpdated();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Gagal menyimpan antrean offline."));
    };
  });
}

export async function getOfflineMovements(
  storeId?: string
): Promise<OfflineStockMovement[]> {
  const db = await openOfflineDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MOVEMENTS, "readonly");
    const store = tx.objectStore(STORE_MOVEMENTS);
    const req = storeId
      ? store.index("by_store").getAll(IDBKeyRange.only(storeId))
      : store.getAll();

    req.onsuccess = () => {
      const rows = (req.result as OfflineStockMovement[]) ?? [];
      rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
      db.close();
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Gagal membaca antrean offline."));
    };
  });
}

export async function updateOfflineMovement(
  id: string,
  patch: Partial<OfflineStockMovement>
): Promise<void> {
  const db = await openOfflineDb();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MOVEMENTS, "readwrite");
    const store = tx.objectStore(STORE_MOVEMENTS);
    const getReq = store.get(id);

    getReq.onsuccess = () => {
      const existing = getReq.result as OfflineStockMovement | undefined;
      if (existing) {
        store.put({ ...existing, ...patch });
      }
    };

    tx.oncomplete = () => {
      db.close();
      notifyQueueUpdated();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Gagal memperbarui antrean offline."));
    };
  });
}

export async function removeOfflineMovement(id: string): Promise<void> {
  const db = await openOfflineDb();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_MOVEMENTS, "readwrite");
    tx.objectStore(STORE_MOVEMENTS).delete(id);
    tx.oncomplete = () => {
      db.close();
      notifyQueueUpdated();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Gagal menghapus item antrean."));
    };
  });
}

export async function countUnsyncedMovements(storeId?: string): Promise<{
  pending: number;
  conflict: number;
  failed: number;
  totalUnsynced: number;
}> {
  try {
    const items = await getOfflineMovements(storeId);
    let pending = 0;
    let conflict = 0;
    let failed = 0;

    for (const item of items) {
      if (item.status === "pending") pending += 1;
      else if (item.status === "conflict") conflict += 1;
      else if (item.status === "failed") failed += 1;
    }

    return {
      pending,
      conflict,
      failed,
      totalUnsynced: pending + conflict + failed,
    };
  } catch {
    return { pending: 0, conflict: 0, failed: 0, totalUnsynced: 0 };
  }
}
