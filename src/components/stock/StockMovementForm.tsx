"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { recordStockInOutAction } from "@/app/actions/stock";
import type { ActionState } from "@/app/actions/auth";
import { FormAlert } from "@/components/ui/FormAlert";
import {
  enqueueOfflineMovement,
  getCachedProducts,
  getOfflineMovements,
  OFFLINE_QUEUE_EVENT,
} from "@/lib/offline/db";
import { computeStockEstimateDiffs } from "@/lib/offline/sync";
import type { SelectableProduct } from "@/lib/queries/stock";
import { formatQuantity } from "@/lib/validation/product";
import { validateStockInOutInput } from "@/lib/validation/stock";

const INITIAL_STATE: ActionState = {};

export function StockMovementForm({
  mode,
  storeId,
  products,
  defaultDate,
  initialProductId,
}: {
  mode: "in" | "out";
  storeId: string;
  products: SelectableProduct[];
  defaultDate: string;
  initialProductId?: string;
}) {
  const [state, formAction, pending] = useActionState(
    recordStockInOutAction,
    INITIAL_STATE
  );

  const [isOnline, setIsOnline] = useState(true);
  const [availableProducts, setAvailableProducts] =
    useState<SelectableProduct[]>(products);
  const [selectedProductId, setSelectedProductId] = useState(
    initialProductId ?? products[0]?.id ?? ""
  );
  const [offlineFeedback, setOfflineFeedback] = useState<ActionState>({});
  const [pendingDeltaByProduct, setPendingDeltaByProduct] = useState<
    Record<string, number>
  >({});

  useEffect(() => {
    setAvailableProducts(products);
  }, [products]);

  useEffect(() => {
    setIsOnline(navigator.onLine);

    async function loadOfflineState() {
      try {
        const cached = await getCachedProducts(storeId);
        if (products.length === 0 && cached.length > 0) {
          setAvailableProducts(cached);
          setSelectedProductId((prev) => prev || cached[0].id);
        }
        const queue = await getOfflineMovements(storeId);
        const baseProducts =
          cached.length > 0
            ? cached
            : products.map((p) => ({
                ...p,
                store_id: storeId,
                updated_at: new Date().toISOString(),
              }));
        const diffs = computeStockEstimateDiffs(baseProducts, queue);
        const map: Record<string, number> = {};
        for (const d of diffs) {
          map[d.productId] = d.pendingDelta;
        }
        setPendingDeltaByProduct(map);
      } catch {
        // Abaikan jika IndexedDB belum siap
      }
    }

    void loadOfflineState();

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onQueueUpdate = () => {
      void loadOfflineState();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(OFFLINE_QUEUE_EVENT, onQueueUpdate);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(OFFLINE_QUEUE_EVENT, onQueueUpdate);
    };
  }, [storeId, products]);

  const selectedProduct = availableProducts.find(
    (p) => p.id === selectedProductId
  );
  const pendingDelta = selectedProduct
    ? pendingDeltaByProduct[selectedProduct.id] ?? 0
    : 0;
  const estimatedLocalStock = selectedProduct
    ? Math.round((Number(selectedProduct.stock) + pendingDelta) * 1000) / 1000
    : 0;

  async function handleClientSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Saat online, biarkan Server Action standar berjalan
    if (navigator.onLine) {
      setOfflineFeedback({});
      return;
    }

    // Saat offline, simpan ke IndexedDB dengan UUID lokal & status pending
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

    const parsed = validateStockInOutInput({
      productId: String(formData.get("productId") ?? ""),
      movementType: mode,
      quantity: String(formData.get("quantity") ?? ""),
      occurredDate: String(formData.get("occurredDate") ?? ""),
      notes: String(formData.get("notes") ?? ""),
    });

    if (!parsed.ok || !parsed.data) {
      setOfflineFeedback({ error: parsed.error });
      return;
    }

    const targetProduct = availableProducts.find(
      (p) => p.id === parsed.data?.productId
    );
    if (!targetProduct) {
      setOfflineFeedback({
        error: "Produk belum tersimpan di perangkat untuk pencatatan offline.",
      });
      return;
    }

    try {
      await enqueueOfflineMovement({
        id: crypto.randomUUID(),
        store_id: storeId,
        product_id: targetProduct.id,
        product_name: targetProduct.name,
        unit: targetProduct.unit,
        movement_type: mode,
        quantity: parsed.data.quantity,
        occurred_at: parsed.data.occurredAtIso,
        notes: parsed.data.notes,
        status: "pending",
        error_message: null,
        server_stock_snapshot: Number(targetProduct.stock),
        movement_number: null,
        created_at: new Date().toISOString(),
        synced_at: null,
      });

      form.reset();
      setSelectedProductId(targetProduct.id);
      setOfflineFeedback({
        success: `Tersimpan offline untuk "${targetProduct.name}" (Menunggu nomor transaksi saat online).`,
      });
    } catch {
      setOfflineFeedback({
        error: "Gagal menyimpan transaksi offline ke penyimpanan perangkat.",
      });
    }
  }

  if (availableProducts.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-3">
        <p className="text-sm text-slate-700">
          {isOnline
            ? "Belum ada produk aktif yang dapat dicatat mutasi stoknya."
            : "Belum ada data produk tersimpan di perangkat untuk mode offline."}
        </p>
        <Link
          href="/produk"
          className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Kelola Produk
        </Link>
      </div>
    );
  }

  const displayError = offlineFeedback.error || state.error;
  const displaySuccess = offlineFeedback.success || state.success;

  return (
    <section className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4">
      {!isOnline && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          Mode Offline aktif: data akan disimpan di perangkat dengan label{" "}
          <strong>Menunggu nomor</strong> dan dikirim otomatis/manual saat
          online.
        </div>
      )}

      <form
        action={formAction}
        onSubmit={(e) => void handleClientSubmit(e)}
        className="space-y-4"
      >
        <FormAlert error={displayError} success={displaySuccess} />

        <input type="hidden" name="movementType" value={mode} />

        <div>
          <label
            htmlFor="productId"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
            Produk <span className="text-rose-600">*</span>
          </label>
          <select
            id="productId"
            name="productId"
            required
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 min-h-[44px] text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          >
            {availableProducts.map((prod) => (
              <option key={prod.id} value={prod.id}>
                {prod.name}
                {prod.sku ? ` (${prod.sku})` : ""} — Stok server:{" "}
                {formatQuantity(prod.stock)} {prod.unit}
              </option>
            ))}
          </select>
          {selectedProduct && (
            <div className="mt-1.5 space-y-0.5 text-xs text-slate-600 tabular-nums-data">
              <p>
                Stok server terakhir:{" "}
                <strong className="text-slate-900">
                  {formatQuantity(selectedProduct.stock)} {selectedProduct.unit}
                </strong>
              </p>
              {pendingDelta !== 0 && (
                <p className="text-amber-800">
                  Perkiraan stok lokal (termasuk antrean offline):{" "}
                  <strong>
                    {formatQuantity(estimatedLocalStock)} {selectedProduct.unit}
                  </strong>
                </p>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="quantity"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Jumlah {selectedProduct ? `(${selectedProduct.unit})` : ""}{" "}
              <span className="text-rose-600">*</span>
            </label>
            <input
              id="quantity"
              name="quantity"
              type="text"
              inputMode="decimal"
              required
              placeholder="Contoh: 5 atau 0,5"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 min-h-[44px] text-sm text-slate-900 tabular-nums-data focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="occurredDate"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Tanggal Transaksi <span className="text-rose-600">*</span>
            </label>
            <input
              id="occurredDate"
              name="occurredDate"
              type="date"
              required
              defaultValue={defaultDate}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 min-h-[44px] text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="notes"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
            Keterangan (Opsional)
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={2}
            placeholder={
              mode === "in"
                ? "Contoh: Kulakan pagi dari pasar"
                : "Contoh: Pemakaian toko / barang keluar harian"
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div className="pt-1 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-emerald-600 px-5 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
          >
            {pending
              ? "Menyimpan..."
              : !isOnline
                ? "Simpan Offline"
                : mode === "in"
                  ? "Simpan Stok Masuk"
                  : "Simpan Stok Keluar"}
          </button>
          <Link
            href="/riwayat-stok"
            className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 min-h-[44px] text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Lihat Riwayat Stok
          </Link>
        </div>
      </form>
    </section>
  );
}
