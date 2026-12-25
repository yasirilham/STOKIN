import type { OfflineQueueStatus } from "@/lib/offline/db";
import type { ValidatedPosItem } from "@/lib/validation/pos";

export interface OfflinePosSale {
  id: string;
  store_id: string;
  items: ValidatedPosItem[];
  total_amount: number;
  paid_amount: number;
  change_amount: number;
  payment_method: string;
  notes: string | null;
  sold_at: string;
  status: OfflineQueueStatus;
  sale_number: string | null;
  error_message: string | null;
  created_at: string;
  synced_at: string | null;
}

const POS_DB_NAME = "stokin-pos-offline-db";
const POS_DB_VERSION = 1;
const STORE_POS_SALES = "offline_pos_sales";

export const POS_OFFLINE_EVENT = "stokin:pos-offline-updated";

function notifyPosUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(POS_OFFLINE_EVENT));
  }
}

function openPosDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB tidak didukung di browser ini."));
      return;
    }

    const request = window.indexedDB.open(POS_DB_NAME, POS_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_POS_SALES)) {
        const store = db.createObjectStore(STORE_POS_SALES, { keyPath: "id" });
        store.createIndex("by_store", "store_id", { unique: false });
        store.createIndex("by_created", "created_at", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Gagal membuka IndexedDB POS."));
  });
}

export async function enqueueOfflinePosSale(
  sale: OfflinePosSale
): Promise<void> {
  const db = await openPosDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_POS_SALES, "readwrite");
    tx.objectStore(STORE_POS_SALES).put(sale);
    tx.oncomplete = () => {
      db.close();
      notifyPosUpdated();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Gagal menyimpan transaksi POS offline."));
    };
  });
}

export async function getOfflinePosSales(
  storeId: string
): Promise<OfflinePosSale[]> {
  const db = await openPosDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_POS_SALES, "readonly");
    const req = tx
      .objectStore(STORE_POS_SALES)
      .index("by_store")
      .getAll(IDBKeyRange.only(storeId));

    req.onsuccess = () => {
      const rows = (req.result as OfflinePosSale[]) ?? [];
      rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
      db.close();
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error("Gagal membaca antrean POS offline."));
    };
  });
}

export async function updateOfflinePosSale(
  id: string,
  patch: Partial<OfflinePosSale>
): Promise<void> {
  const db = await openPosDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_POS_SALES, "readwrite");
    const store = tx.objectStore(STORE_POS_SALES);
    const req = store.get(id);
    req.onsuccess = () => {
      const existing = req.result as OfflinePosSale | undefined;
      if (existing) {
        store.put({ ...existing, ...patch });
      }
    };
    tx.oncomplete = () => {
      db.close();
      notifyPosUpdated();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Gagal memperbarui transaksi POS offline."));
    };
  });
}

export async function removeOfflinePosSale(id: string): Promise<void> {
  const db = await openPosDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_POS_SALES, "readwrite");
    tx.objectStore(STORE_POS_SALES).delete(id);
    tx.oncomplete = () => {
      db.close();
      notifyPosUpdated();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Gagal menghapus antrean POS."));
    };
  });
}

export function sortPosQueueFifo(items: OfflinePosSale[]): OfflinePosSale[] {
  return [...items]
    .filter((item) => item.status === "pending" || item.status === "failed")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}
