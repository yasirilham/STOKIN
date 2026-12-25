"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  WifiOff,
} from "lucide-react";
import { createPosSaleAction } from "@/app/actions/pos";
import { ReceiptPrintModal } from "@/components/pos/ReceiptPrintModal";
import { FormAlert } from "@/components/ui/FormAlert";
import {
  getCachedProducts,
  saveCachedProducts,
} from "@/lib/offline/db";
import {
  enqueueOfflinePosSale,
  getOfflinePosSales,
  POS_OFFLINE_EVENT,
  removeOfflinePosSale,
  sortPosQueueFifo,
  updateOfflinePosSale,
  type OfflinePosSale,
} from "@/lib/offline/pos-db";
import type { ReceiptData } from "@/lib/pos/receipt";
import type { SelectableProduct } from "@/lib/queries/stock";
import { formatQuantity, formatRupiah } from "@/lib/validation/product";
import { validatePosSaleInput } from "@/lib/validation/pos";
import { formatJakartaDateTime } from "@/lib/validation/stock";

interface CartItem {
  productId: string;
  productName: string;
  unit: string;
  availableStock: number;
  quantity: string;
  unitPrice: string;
}

export function PosTerminal({
  storeId,
  storeName,
  storeAddress,
  storePhone,
  initialProducts,
}: {
  storeId: string;
  storeName: string;
  storeAddress: string | null;
  storePhone: string | null;
  initialProducts: SelectableProduct[];
}) {
  const [isOnline, setIsOnline] = useState(true);
  const [products, setProducts] = useState<SelectableProduct[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ error?: string; success?: string }>(
    {}
  );
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [offlineQueue, setOfflineQueue] = useState<OfflinePosSale[]>([]);
  const [syncingPos, setSyncingPos] = useState(false);

  const loadOfflinePos = useCallback(async () => {
    try {
      const [cached, queue] = await Promise.all([
        getCachedProducts(storeId),
        getOfflinePosSales(storeId),
      ]);
      if (initialProducts.length === 0 && cached.length > 0) {
        setProducts(cached);
      }
      setOfflineQueue(queue);
    } catch {
      // Abaikan jika IndexedDB tidak tersedia
    }
  }, [storeId, initialProducts.length]);

  useEffect(() => {
    setIsOnline(navigator.onLine);
    void loadOfflinePos();

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onPosUpdate = () => void loadOfflinePos();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(POS_OFFLINE_EVENT, onPosUpdate);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(POS_OFFLINE_EVENT, onPosUpdate);
    };
  }, [loadOfflinePos]);

  function addToCart(prod: SelectableProduct) {
    setFeedback({});
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === prod.id);
      if (existing) {
        const nextQty = (Number(existing.quantity.replace(",", ".")) || 0) + 1;
        return prev.map((c) =>
          c.productId === prod.id ? { ...c, quantity: String(nextQty) } : c
        );
      }
      return [
        ...prev,
        {
          productId: prod.id,
          productName: prod.name,
          unit: prod.unit,
          availableStock: Number(prod.stock),
          quantity: "1",
          unitPrice:
            prod.selling_price !== null && prod.selling_price !== undefined
              ? String(prod.selling_price)
              : "0",
        },
      ];
    });
  }

  function updateCartItem(productId: string, patch: Partial<CartItem>) {
    setCart((prev) =>
      prev.map((c) => (c.productId === productId ? { ...c, ...patch } : c))
    );
  }

  function removeCartItem(productId: string) {
    setCart((prev) => prev.filter((c) => c.productId !== productId));
  }

  const totalAmount = cart.reduce((sum, item) => {
    const qty = Number(item.quantity.replace(",", ".")) || 0;
    const price = Number(item.unitPrice.replace(",", ".")) || 0;
    if (qty <= 0 || price < 0) return sum;
    return Math.round((sum + qty * price) * 100) / 100;
  }, 0);

  const numericPaid = Number(paidAmount.replace(",", ".")) || 0;
  const changeAmount = Math.max(0, Math.round((numericPaid - totalAmount) * 100) / 100);

  async function refreshProductList() {
    if (!navigator.onLine) return;
    try {
      const res = await fetch("/api/offline/products", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { products?: SelectableProduct[] };
      if (Array.isArray(json.products)) {
        setProducts(json.products);
        await saveCachedProducts(storeId, json.products);
      }
    } catch {
      // Abaikan
    }
  }

  async function handleCheckout() {
    setFeedback({});

    const parsed = validatePosSaleInput({
      items: cart.map((c) => ({
        productId: c.productId,
        productName: c.productName,
        unit: c.unit,
        quantity: c.quantity,
        unitPrice: c.unitPrice,
      })),
      paidAmount,
      paymentMethod,
      notes,
    });

    if (!parsed.ok || !parsed.data) {
      setFeedback({ error: parsed.error });
      return;
    }

    setSubmitting(true);
    try {
      if (navigator.onLine) {
        const res = await createPosSaleAction({
          items: cart.map((c) => ({
            productId: c.productId,
            productName: c.productName,
            unit: c.unit,
            quantity: c.quantity,
            unitPrice: c.unitPrice,
          })),
          paidAmount,
          paymentMethod,
          notes,
        });

        if (res.error || !res.sale) {
          setFeedback({ error: res.error || "Gagal memproses penjualan." });
          return;
        }

        setActiveReceipt({
          storeName,
          storeAddress,
          storePhone,
          saleNumber: res.sale.saleNumber,
          soldAt: res.sale.soldAt,
          totalAmount: res.sale.totalAmount,
          paidAmount: res.sale.paidAmount,
          changeAmount: res.sale.changeAmount,
          paymentMethod: res.sale.paymentMethod,
          items: res.sale.items,
        });

        setCart([]);
        setPaidAmount("");
        setNotes("");
        setFeedback({ success: res.success });
        await refreshProductList();
      } else {
        // POS Offline (simpan ke IndexedDB dengan UUID)
        const saleId = crypto.randomUUID();
        const soldAt = new Date().toISOString();

        await enqueueOfflinePosSale({
          id: saleId,
          store_id: storeId,
          items: parsed.data.items,
          total_amount: parsed.data.totalAmount,
          paid_amount: parsed.data.paidAmount,
          change_amount: parsed.data.changeAmount,
          payment_method: parsed.data.paymentMethod,
          notes: parsed.data.notes,
          sold_at: soldAt,
          status: "pending",
          sale_number: null,
          error_message: null,
          created_at: soldAt,
          synced_at: null,
        });

        setActiveReceipt({
          storeName,
          storeAddress,
          storePhone,
          saleNumber: `Menunggu nomor (${saleId.slice(0, 8)})`,
          soldAt,
          totalAmount: parsed.data.totalAmount,
          paidAmount: parsed.data.paidAmount,
          changeAmount: parsed.data.changeAmount,
          paymentMethod: parsed.data.paymentMethod,
          items: parsed.data.items,
        });

        setCart([]);
        setPaidAmount("");
        setNotes("");
        setFeedback({
          success:
            "Transaksi POS tersimpan offline (Menunggu nomor saat tersinkron).",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSyncPosQueue() {
    if (!navigator.onLine) {
      setFeedback({ error: "Perangkat masih offline." });
      return;
    }

    setSyncingPos(true);
    const fifo = sortPosQueueFifo(offlineQueue);
    let synced = 0;

    for (const item of fifo) {
      try {
        const res = await fetch("/api/offline/pos-sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: item.id,
            soldAt: item.sold_at,
            paidAmount: item.paid_amount,
            paymentMethod: item.payment_method,
            notes: item.notes,
            items: item.items.map((it) => ({
              productId: it.productId,
              productName: it.productName,
              unit: it.unit,
              quantity: String(it.quantity),
              unitPrice: String(it.unitPrice),
            })),
          }),
        });

        const body = (await res.json()) as {
          status?: string;
          saleNumber?: string;
          message?: string;
        };

        if (res.ok && body.status === "synced") {
          synced += 1;
          await updateOfflinePosSale(item.id, {
            status: "synced",
            sale_number: body.saleNumber ?? item.sale_number,
            error_message: null,
            synced_at: new Date().toISOString(),
          });
        } else if (res.status === 409 || body.status === "conflict") {
          await updateOfflinePosSale(item.id, {
            status: "conflict",
            error_message: body.message ?? "Stok tidak mencukupi di server.",
          });
        } else {
          await updateOfflinePosSale(item.id, {
            status: "failed",
            error_message: body.message ?? "Gagal menyinkronkan.",
          });
        }
      } catch {
        await updateOfflinePosSale(item.id, {
          status: "failed",
          error_message: "Koneksi terputus saat sinkronisasi.",
        });
      }
    }

    await refreshProductList();
    await loadOfflinePos();
    setSyncingPos(false);
    setFeedback({
      success:
        fifo.length === 0
          ? "Tidak ada antrean POS yang perlu disinkronkan."
          : `${synced} dari ${fifo.length} transaksi POS berhasil disinkronkan.`,
    });
  }

  const filteredProducts = products.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      (p.sku && p.sku.toLowerCase().includes(q))
    );
  });

  const unsyncedQueue = offlineQueue.filter((q) => q.status !== "synced");

  return (
    <div className="space-y-6">
      {!isOnline && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 flex items-center gap-2">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Mode POS Offline: transaksi disimpan di perangkat dan divalidasi
            ulang saat online.
          </span>
        </div>
      )}

      {(feedback.error || feedback.success) && (
        <FormAlert error={feedback.error} success={feedback.success} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kiri: Daftar Produk */}
        <section className="lg:col-span-7 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
          <div className="relative">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk atau SKU..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 min-h-[44px] text-sm"
            />
          </div>

          {filteredProducts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Tidak ada produk yang cocok.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
              {filteredProducts.map((prod) => (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => addToCart(prod)}
                  className="text-left rounded-xl border border-slate-200 p-3 hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {prod.name}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums-data">
                      Stok: {formatQuantity(prod.stock)} {prod.unit}
                    </p>
                    <p className="text-xs font-semibold text-emerald-700 tabular-nums-data mt-0.5">
                      {prod.selling_price !== null &&
                      prod.selling_price !== undefined
                        ? formatRupiah(prod.selling_price)
                        : "Harga manual"}
                    </p>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Kanan: Keranjang & Pembayaran */}
        <section className="lg:col-span-5 rounded-2xl bg-white p-5 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ShoppingBag className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Keranjang Belanja
            </h2>
          </div>

          {cart.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Pilih produk di sebelah kiri untuk memulai transaksi.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
              {cart.map((item) => {
                const qty = Number(item.quantity.replace(",", ".")) || 0;
                const price = Number(item.unitPrice.replace(",", ".")) || 0;
                const sub = Math.max(0, qty * price);
                return (
                  <div
                    key={item.productId}
                    className="rounded-xl border border-slate-200 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {item.productName}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeCartItem(item.productId)}
                        className="text-rose-600 hover:text-rose-800 p-1"
                        aria-label="Hapus item"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-500">
                          Jumlah ({item.unit})
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={item.quantity}
                          onChange={(e) =>
                            updateCartItem(item.productId, {
                              quantity: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-2.5 min-h-[36px] text-sm tabular-nums-data"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">
                          Harga Satuan (Rp)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateCartItem(item.productId, {
                              unitPrice: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 px-2.5 min-h-[36px] text-sm tabular-nums-data"
                        />
                      </div>
                    </div>
                    <p className="text-right text-xs font-semibold text-slate-800 tabular-nums-data">
                      Subtotal: {formatRupiah(sub)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t border-slate-200 pt-3 space-y-3">
            <div className="flex justify-between items-center text-base font-bold text-slate-900 tabular-nums-data">
              <span>Total</span>
              <span>{formatRupiah(totalAmount)}</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Metode Bayar
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[42px] text-sm"
                >
                  <option value="cash">Tunai</option>
                  <option value="qris">QRIS</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nominal Bayar (Rp)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder={String(totalAmount || 0)}
                  className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm tabular-nums-data"
                />
              </div>
            </div>

            <div className="flex justify-between text-xs text-slate-600 tabular-nums-data">
              <span>Kembalian:</span>
              <strong className="text-emerald-700">
                {formatRupiah(changeAmount)}
              </strong>
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan transaksi (opsional)"
              className="w-full rounded-lg border border-slate-300 px-3 min-h-[40px] text-sm"
            />

            <button
              type="button"
              disabled={submitting || cart.length === 0}
              onClick={() => void handleCheckout()}
              className="w-full rounded-lg bg-emerald-600 px-4 min-h-[46px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              {submitting
                ? "Memproses..."
                : isOnline
                  ? "Simpan & Cetak Struk"
                  : "Simpan POS Offline"}
            </button>
          </div>
        </section>
      </div>

      {/* Antrean POS Offline & Penanganan Konflik */}
      {unsyncedQueue.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Antrean POS Offline ({unsyncedQueue.length})
              </h2>
              <p className="text-xs text-slate-500">
                Server akan memvalidasi ulang stok saat disinkronkan.
              </p>
            </div>
            <button
              type="button"
              disabled={!isOnline || syncingPos}
              onClick={() => void handleSyncPosQueue()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 min-h-[38px] text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncingPos ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{syncingPos ? "Menyinkronkan..." : "Sinkronkan POS"}</span>
            </button>
          </div>

          <ul className="divide-y divide-slate-100">
            {unsyncedQueue.map((q) => (
              <li key={q.id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 tabular-nums-data">
                      {formatRupiah(q.total_amount)} • {q.items.length} item
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatJakartaDateTime(q.sold_at)} • Status:{" "}
                      <strong>{q.status}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeOfflinePosSale(q.id)}
                    className="rounded-lg border border-rose-200 px-3 min-h-[34px] text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    Batalkan Antrean
                  </button>
                </div>

                {q.error_message && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800 flex items-start gap-2">
                    <AlertTriangle
                      className="h-4 w-4 shrink-0 mt-0.5 text-rose-600"
                      aria-hidden="true"
                    />
                    <span>{q.error_message}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {activeReceipt && (
        <ReceiptPrintModal
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
}
