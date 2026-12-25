"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { createPurchaseAction } from "@/app/actions/purchase";
import type { ActionState } from "@/app/actions/auth";
import { FormAlert } from "@/components/ui/FormAlert";
import type { SelectableProduct } from "@/lib/queries/stock";
import { formatQuantity, formatRupiah } from "@/lib/validation/product";
import { formatJakartaDateTime } from "@/lib/validation/stock";
import type { PurchaseRecord, SupplierRecord } from "@/types/database";

const INITIAL_STATE: ActionState = {};

interface DraftItem {
  key: string;
  productId: string;
  quantity: string;
  unitCost: string;
}

export function PurchaseManager({
  suppliers,
  products,
  recentPurchases,
  defaultDate,
}: {
  suppliers: Pick<SupplierRecord, "id" | "name" | "phone">[];
  products: SelectableProduct[];
  recentPurchases: PurchaseRecord[];
  defaultDate: string;
}) {
  const [state, formAction, pending] = useActionState(
    createPurchaseAction,
    INITIAL_STATE
  );

  const [items, setItems] = useState<DraftItem[]>(() => [
    {
      key: "row-1",
      productId: products[0]?.id ?? "",
      quantity: "1",
      unitCost: "0",
    },
  ]);

  function addRow() {
    setItems((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}-${prev.length}`,
        productId: products[0]?.id ?? "",
        quantity: "1",
        unitCost: "0",
      },
    ]);
  }

  function updateRow(key: string, patch: Partial<DraftItem>) {
    setItems((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
  }

  function removeRow(key: string) {
    setItems((prev) =>
      prev.length <= 1 ? prev : prev.filter((row) => row.key !== key)
    );
  }

  const estimatedTotal = items.reduce((sum, row) => {
    const qty = Number(row.quantity.replace(",", ".")) || 0;
    const cost = Number(row.unitCost.replace(",", ".")) || 0;
    if (qty < 0 || cost < 0) return sum;
    return sum + qty * cost;
  }, 0);

  if (suppliers.length === 0 || products.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-3">
        <p className="text-sm text-slate-700">
          {suppliers.length === 0
            ? "Belum ada supplier aktif. Tambahkan supplier terlebih dahulu sebelum mencatat pembelian."
            : "Belum ada produk aktif untuk dicatat pembeliannya."}
        </p>
        <Link
          href={suppliers.length === 0 ? "/supplier" : "/produk"}
          className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700"
        >
          {suppliers.length === 0 ? "Tambah Supplier" : "Tambah Produk"}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-6 border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Catat Pembelian dari Supplier
        </h2>

        <form action={formAction} className="space-y-4">
          <FormAlert error={state.error} success={state.success} />

          <input
            type="hidden"
            name="itemsJson"
            value={JSON.stringify(
              items.map(({ productId, quantity, unitCost }) => ({
                productId,
                quantity,
                unitCost,
              }))
            )}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="supplierId"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Supplier <span className="text-rose-600">*</span>
              </label>
              <select
                id="supplierId"
                name="supplierId"
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 min-h-[44px] text-sm"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.phone})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="purchasedDate"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Tanggal Pembelian <span className="text-rose-600">*</span>
              </label>
              <input
                id="purchasedDate"
                name="purchasedDate"
                type="date"
                required
                defaultValue={defaultDate}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 min-h-[44px] text-sm"
              />
            </div>
          </div>

          {/* Daftar Item Pembelian */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-700">
                Daftar Barang Dibeli
              </p>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 min-h-[36px] text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Baris</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {items.map((row) => {
                const prod = products.find((p) => p.id === row.productId);
                return (
                  <div
                    key={row.key}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 items-end"
                  >
                    <div className="sm:col-span-5">
                      <label className="block text-xs text-slate-600 mb-1">
                        Produk
                      </label>
                      <select
                        value={row.productId}
                        onChange={(e) =>
                          updateRow(row.key, { productId: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[40px] text-sm"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (Stok: {formatQuantity(p.stock)} {p.unit})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-xs text-slate-600 mb-1">
                        Jumlah {prod ? `(${prod.unit})` : ""}
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(row.key, { quantity: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[40px] text-sm tabular-nums-data"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-xs text-slate-600 mb-1">
                        Harga Beli / Satuan (Rp)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={row.unitCost}
                        onChange={(e) =>
                          updateRow(row.key, { unitCost: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[40px] text-sm tabular-nums-data"
                      />
                    </div>

                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        disabled={items.length <= 1}
                        aria-label="Hapus baris"
                        className="inline-flex items-center justify-center rounded-lg border border-rose-200 min-h-[40px] min-w-[40px] text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="notes"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Catatan Pembelian (Opsional)
            </label>
            <input
              id="notes"
              name="notes"
              type="text"
              placeholder="Contoh: Nota faktur #123"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 min-h-[42px] text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <p className="text-sm text-slate-700 tabular-nums-data">
              Total Pembelian:{" "}
              <strong className="text-lg text-slate-900">
                {formatRupiah(estimatedTotal)}
              </strong>
            </p>
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-emerald-600 px-5 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {pending
                ? "Menyimpan..."
                : "Simpan Pembelian & Tambah Stok"}
            </button>
          </div>
        </form>
      </section>

      {/* Riwayat Pembelian Terbaru */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Riwayat Pembelian Terbaru
          </h2>
        </div>

        {recentPurchases.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada catatan pembelian dari supplier.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">No. Pembelian</th>
                  <th className="px-4 py-3">Waktu (WIB)</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentPurchases.map((pur) => (
                  <tr key={pur.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {pur.purchase_number}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatJakartaDateTime(pur.purchased_at)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {pur.suppliers?.name ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums-data text-slate-900">
                      {formatRupiah(pur.total_amount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {pur.notes || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
