"use client";

import { useActionState, useState } from "react";
import { Printer, RotateCcw, Search, X } from "lucide-react";
import { recordSaleReturnAction } from "@/app/actions/sales-return";
import type { ActionState } from "@/app/actions/auth";
import { ReceiptPrintModal } from "@/components/pos/ReceiptPrintModal";
import { FormAlert } from "@/components/ui/FormAlert";
import type { ReceiptData } from "@/lib/pos/receipt";
import { formatQuantity, formatRupiah } from "@/lib/validation/product";
import { formatJakartaDateTime } from "@/lib/validation/stock";
import type { SaleItemRecord, SaleRecord } from "@/types/database";

export interface SaleWithItems extends SaleRecord {
  sale_items: SaleItemRecord[];
}

const INITIAL_STATE: ActionState = {};

export function SalesReportManager({
  storeName,
  storeAddress,
  storePhone,
  sales,
  summary,
  searchQuery,
  typeFilter,
  dateFrom,
  dateTo,
}: {
  storeName: string;
  storeAddress: string | null;
  storePhone: string | null;
  sales: SaleWithItems[];
  summary: {
    completedSalesCount: number;
    cancelledSalesCount: number;
    returnsCount: number;
    netSalesAmount: number;
    returnsAmount: number;
  };
  searchQuery: string;
  typeFilter: string;
  dateFrom: string;
  dateTo: string;
}) {
  const [returnState, returnAction, returnPending] = useActionState(
    recordSaleReturnAction,
    INITIAL_STATE
  );

  const [returningSale, setReturningSale] = useState<SaleWithItems | null>(
    null
  );
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);

  return (
    <div className="space-y-6">
      {(returnState.error || returnState.success) && (
        <FormAlert error={returnState.error} success={returnState.success} />
      )}

      {/* Filter Periode & Pencarian */}
      <section className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200 shadow-sm">
        <form
          method="GET"
          action="/laporan-penjualan"
          className="grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <div className="sm:col-span-4 relative">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              name="q"
              type="search"
              defaultValue={searchQuery}
              placeholder="Cari nomor struk (POS / RET)..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 min-h-[42px] text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <select
              name="jenis"
              defaultValue={typeFilter}
              aria-label="Filter jenis transaksi"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[42px] text-sm"
            >
              <option value="all">Semua</option>
              <option value="sale">Penjualan</option>
              <option value="return">Retur</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <input
              name="dari"
              type="date"
              defaultValue={dateFrom}
              aria-label="Tanggal mulai"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[42px] text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <input
              name="sampai"
              type="date"
              defaultValue={dateTo}
              aria-label="Tanggal akhir"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[42px] text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-600 px-3 min-h-[42px] text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Tampilkan
            </button>
          </div>
        </form>
      </section>

      {/* Ringkasan Penjualan */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Transaksi Berhasil
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums-data">
            {summary.completedSalesCount} transaksi
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums-data">
            Dibatalkan/diretur: {summary.cancelledSalesCount}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Total Penjualan Bersih
          </p>
          <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums-data">
            {formatRupiah(summary.netSalesAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Transaksi berstatus selesai
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Total Retur
          </p>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums-data">
            {formatRupiah(summary.returnsAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums-data">
            {summary.returnsCount} catatan retur
          </p>
        </div>
      </section>

      {/* Form Retur / Pembatalan */}
      {returningSale && (
        <section className="rounded-2xl bg-white p-5 border border-rose-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Retur / Batalkan Transaksi {returningSale.sale_number}
              </h2>
              <p className="text-xs text-slate-600 tabular-nums-data">
                Total: {formatRupiah(returningSale.total_amount)} • Stok seluruh
                item akan dikembalikan otomatis ke gudang.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReturningSale(null)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              aria-label="Tutup form retur"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <form
            action={async (fd) => {
              await returnAction(fd);
              setReturningSale(null);
            }}
            className="space-y-3"
          >
            <input
              type="hidden"
              name="parentSaleId"
              value={returningSale.id}
            />
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alasan Pembatalan / Retur{" "}
                <span className="text-rose-600">*</span>
              </label>
              <input
                name="reason"
                type="text"
                required
                minLength={3}
                placeholder="Contoh: Pembeli membatalkan pesanan / barang dikembalikan"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturningSale(null)}
                className="rounded-lg border border-slate-300 px-4 min-h-[40px] text-xs font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={returnPending}
                className="rounded-lg bg-rose-600 px-4 min-h-[40px] text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {returnPending ? "Memproses..." : "Konfirmasi Retur & Kembalikan Stok"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tabel Transaksi Penjualan & Retur */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {sales.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada transaksi penjualan pada periode atau filter yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">No. Transaksi</th>
                  <th className="px-4 py-3">Waktu (WIB)</th>
                  <th className="px-4 py-3">Jenis &amp; Status</th>
                  <th className="px-4 py-3">Detail Item</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3 font-mono text-xs text-slate-800 whitespace-nowrap">
                      {sale.sale_number}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatJakartaDateTime(sale.sold_at)}
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      {sale.sale_type === "return" ? (
                        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                          Retur
                        </span>
                      ) : sale.status === "cancelled" ? (
                        <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                          Dibatalkan
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          Selesai ({sale.payment_method.toUpperCase()})
                        </span>
                      )}
                      {sale.notes && (
                        <p className="text-xs text-slate-500">{sale.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      <ul className="space-y-0.5">
                        {sale.sale_items.map((it) => (
                          <li key={it.id} className="tabular-nums-data">
                            {it.product_name} ({formatQuantity(it.quantity)}{" "}
                            {it.unit} × {formatRupiah(it.unit_price)})
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums-data text-slate-900 whitespace-nowrap">
                      {formatRupiah(sale.total_amount)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        {sale.sale_type === "sale" && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveReceipt({
                                storeName,
                                storeAddress,
                                storePhone,
                                saleNumber: sale.sale_number,
                                soldAt: sale.sold_at,
                                totalAmount: sale.total_amount,
                                paidAmount: sale.paid_amount,
                                changeAmount: sale.change_amount,
                                paymentMethod: sale.payment_method,
                                items: sale.sale_items.map((it) => ({
                                  productName: it.product_name,
                                  quantity: it.quantity,
                                  unit: it.unit,
                                  unitPrice: it.unit_price,
                                  subtotal: it.subtotal,
                                })),
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 min-h-[34px] text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Struk</span>
                          </button>
                        )}
                        {sale.sale_type === "sale" &&
                          sale.status === "completed" && (
                            <button
                              type="button"
                              onClick={() => setReturningSale(sale)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 min-h-[34px] text-xs font-medium text-rose-700 hover:bg-rose-50"
                            >
                              <RotateCcw
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Retur</span>
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {activeReceipt && (
        <ReceiptPrintModal
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}
    </div>
  );
}
