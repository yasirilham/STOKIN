"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  getCachedProducts,
  getOfflineMovements,
  OFFLINE_QUEUE_EVENT,
  removeOfflineMovement,
  saveCachedProducts,
  updateOfflineMovement,
  type CachedOfflineProduct,
  type OfflineStockMovement,
} from "@/lib/offline/db";
import {
  computeStockEstimateDiffs,
  sortSyncQueueFifo,
  type SyncApiResponse,
} from "@/lib/offline/sync";
import { formatQuantity, parseNonNegativeQuantity } from "@/lib/validation/product";
import { formatJakartaDateTime } from "@/lib/validation/stock";

function QueueStatusBadge({ status }: { status: OfflineStockMovement["status"] }) {
  switch (status) {
    case "synced":
      return (
        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
          Tersinkron
        </span>
      );
    case "conflict":
      return (
        <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
          Konflik
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
          Gagal
        </span>
      );
    default:
      return (
        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
          Menunggu nomor
        </span>
      );
  }
}

export function SyncStatusManager({ storeId }: { storeId: string }) {
  const [isOnline, setIsOnline] = useState(true);
  const [products, setProducts] = useState<CachedOfflineProduct[]>([]);
  const [queue, setQueue] = useState<OfflineStockMovement[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingQty, setEditingQty] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [cachedProds, items] = await Promise.all([
        getCachedProducts(storeId),
        getOfflineMovements(storeId),
      ]);
      setProducts(cachedProds);
      setQueue(items);
    } catch {
      // IndexedDB tidak tersedia
    }
  }, [storeId]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    void loadData();

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onQueue = () => void loadData();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(OFFLINE_QUEUE_EVENT, onQueue);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(OFFLINE_QUEUE_EVENT, onQueue);
    };
  }, [loadData]);

  async function refreshServerProductCache() {
    if (!navigator.onLine) return;
    try {
      const res = await fetch("/api/offline/products", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        products?: Array<{
          id: string;
          name: string;
          sku: string | null;
          unit: string;
          stock: number;
          min_stock: number;
        }>;
      };
      if (Array.isArray(json.products)) {
        await saveCachedProducts(storeId, json.products);
      }
    } catch {
      // Abaikan
    }
  }

  async function syncSingleItem(item: OfflineStockMovement): Promise<boolean> {
    try {
      const res = await fetch("/api/offline/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          productId: item.product_id,
          movementType: item.movement_type,
          quantity: item.quantity,
          occurredAt: item.occurred_at,
          notes: item.notes,
        }),
      });

      const body = (await res.json()) as SyncApiResponse;

      if (res.ok && body.status === "synced") {
        await updateOfflineMovement(item.id, {
          status: "synced",
          movement_number: body.movementNumber ?? item.movement_number,
          error_message: null,
          server_stock_snapshot: body.stockAfter ?? item.server_stock_snapshot,
          synced_at: new Date().toISOString(),
        });
        return true;
      }

      if (res.status === 409 || body.status === "conflict") {
        await updateOfflineMovement(item.id, {
          status: "conflict",
          error_message: body.message,
          server_stock_snapshot:
            body.serverStock ?? item.server_stock_snapshot,
        });
        return false;
      }

      await updateOfflineMovement(item.id, {
        status: "failed",
        error_message: body.message || "Gagal mengirim ke server.",
      });
      return false;
    } catch {
      await updateOfflineMovement(item.id, {
        status: "failed",
        error_message: "Koneksi terputus saat mengirim antrean.",
      });
      return false;
    }
  }

  async function handleSyncAll() {
    if (!navigator.onLine) {
      setSyncMessage("Perangkat masih offline. Hubungkan ke internet terlebih dahulu.");
      return;
    }

    setSyncing(true);
    setSyncMessage(null);

    const fifoItems = sortSyncQueueFifo(queue);
    let syncedCount = 0;

    for (const item of fifoItems) {
      const ok = await syncSingleItem(item);
      if (ok) syncedCount += 1;
    }

    await refreshServerProductCache();
    await loadData();
    setSyncing(false);

    setSyncMessage(
      fifoItems.length === 0
        ? "Tidak ada antrean yang perlu disinkronkan."
        : `${syncedCount} dari ${fifoItems.length} transaksi berhasil disinkronkan.`
    );
  }

  async function handleSaveConflictQuantity(item: OfflineStockMovement) {
    const parsed = parseNonNegativeQuantity(editingQty, "Jumlah baru", false);
    if (!parsed.ok || parsed.data === undefined || parsed.data <= 0) {
      setEditError(parsed.error ?? "Jumlah harus lebih besar dari 0.");
      return;
    }

    setEditError(null);
    await updateOfflineMovement(item.id, {
      quantity: parsed.data,
      status: "pending",
      error_message: null,
    });
    setEditingId(null);

    if (navigator.onLine) {
      setSyncing(true);
      await syncSingleItem({ ...item, quantity: parsed.data, status: "pending" });
      await refreshServerProductCache();
      setSyncing(false);
    }
    await loadData();
  }

  async function handleCancelItem(id: string) {
    await removeOfflineMovement(id);
    await loadData();
  }

  async function handleClearSynced() {
    const syncedItems = queue.filter((q) => q.status === "synced");
    for (const item of syncedItems) {
      await removeOfflineMovement(item.id);
    }
    await loadData();
  }

  const diffs = computeStockEstimateDiffs(products, queue);
  const pendingCount = queue.filter((q) => q.status === "pending").length;
  const conflictCount = queue.filter((q) => q.status === "conflict").length;
  const failedCount = queue.filter((q) => q.status === "failed").length;
  const syncedCount = queue.filter((q) => q.status === "synced").length;

  return (
    <div className="space-y-6">
      {/* Ringkasan Koneksi & Tombol Sinkron */}
      <section className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {isOnline ? (
              <Wifi className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            ) : (
              <WifiOff className="h-5 w-5 text-amber-600" aria-hidden="true" />
            )}
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Status Koneksi: {isOnline ? "Online" : "Offline"}
              </p>
              <p className="text-xs text-slate-500 tabular-nums-data">
                {products.length} produk tersimpan di perangkat
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!isOnline || syncing}
            onClick={() => void handleSyncAll()}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{syncing ? "Menyinkronkan..." : "Sinkronkan Sekarang"}</span>
          </button>
        </div>

        {syncMessage && (
          <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            {syncMessage}
          </p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
            <p className="text-xs text-slate-500">Menunggu</p>
            <p className="text-xl font-bold text-slate-900 tabular-nums-data">
              {pendingCount}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50 p-3 border border-rose-200">
            <p className="text-xs text-rose-700">Konflik</p>
            <p className="text-xl font-bold text-rose-700 tabular-nums-data">
              {conflictCount}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 p-3 border border-amber-200">
            <p className="text-xs text-amber-800">Gagal</p>
            <p className="text-xl font-bold text-amber-800 tabular-nums-data">
              {failedCount}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-200">
            <p className="text-xs text-emerald-700">Tersinkron</p>
            <p className="text-xl font-bold text-emerald-700 tabular-nums-data">
              {syncedCount}
            </p>
          </div>
        </div>
      </section>

      {/* Perbedaan Stok Server vs Perkiraan Lokal (F-OFF-04) */}
      {diffs.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Perbandingan Stok Server &amp; Perkiraan Lokal
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-4 py-3 text-right">Stok Server</th>
                  <th className="px-4 py-3 text-right">Selisih Antrean</th>
                  <th className="px-4 py-3 text-right">Perkiraan Lokal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {diffs.map((d) => (
                  <tr key={d.productId}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {d.productName}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-data text-slate-600">
                      {formatQuantity(d.serverStock)} {d.unit}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-data font-medium text-amber-700">
                      {d.pendingDelta > 0
                        ? `+${formatQuantity(d.pendingDelta)}`
                        : formatQuantity(d.pendingDelta)}{" "}
                      {d.unit}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-data font-semibold text-slate-900">
                      {formatQuantity(d.estimatedLocalStock)} {d.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Daftar Antrean Transaksi Offline */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Antrean Transaksi Perangkat ({queue.length})
          </h2>
          {syncedCount > 0 && (
            <button
              type="button"
              onClick={() => void handleClearSynced()}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
            >
              Bersihkan yang sudah tersinkron
            </button>
          )}
        </div>

        {queue.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <CheckCircle2
              className="h-8 w-8 text-emerald-600 mx-auto"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-slate-900">
              Tidak ada antrean offline
            </p>
            <p className="text-xs text-slate-500">
              Transaksi stok masuk/keluar yang dicatat saat offline akan muncul
              di sini.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {queue.map((item) => {
              const isEditing = editingId === item.id;

              return (
                <li key={item.id} className="p-4 sm:p-5 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {item.product_name}
                        </span>
                        <QueueStatusBadge status={item.status} />
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums-data">
                        {item.movement_type === "in"
                          ? "Stok Masuk (+)"
                          : "Stok Keluar (-)"}{" "}
                        •{" "}
                        <strong className="text-slate-800">
                          {formatQuantity(item.quantity)} {item.unit}
                        </strong>{" "}
                        • {formatJakartaDateTime(item.occurred_at)}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {item.movement_number
                          ? `No: ${item.movement_number}`
                          : `Menunggu nomor • UUID: ${item.id.slice(0, 8)}`}
                      </p>
                    </div>

                    {item.status !== "synced" && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditingQty(String(item.quantity));
                            setEditError(null);
                          }}
                          className="rounded-lg border border-slate-200 px-3 min-h-[36px] text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Ubah Jumlah
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCancelItem(item.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 min-h-[36px] text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Batalkan</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {item.error_message && (
                    <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800 flex items-start gap-2">
                      <AlertTriangle
                        className="h-4 w-4 shrink-0 mt-0.5 text-rose-600"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-semibold">{item.error_message}</p>
                        {item.server_stock_snapshot !== null && (
                          <p className="mt-0.5 tabular-nums-data">
                            Stok server saat ini:{" "}
                            <strong>
                              {formatQuantity(item.server_stock_snapshot)}{" "}
                              {item.unit}
                            </strong>
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {isEditing && (
                    <div className="pt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={editingQty}
                        onChange={(e) => setEditingQty(e.target.value)}
                        className="w-36 rounded-lg border border-slate-300 px-3 min-h-[38px] text-sm tabular-nums-data"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveConflictQuantity(item)}
                        className="rounded-lg bg-emerald-600 px-3.5 min-h-[38px] text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Simpan &amp; Coba Kirim
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-slate-300 px-3 min-h-[38px] text-xs font-medium text-slate-700"
                      >
                        Tutup
                      </button>
                      {editError && (
                        <p className="w-full text-xs text-rose-700">
                          {editError}
                        </p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
