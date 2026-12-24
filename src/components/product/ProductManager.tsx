"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Archive, Pencil, Plus, Search, X } from "lucide-react";
import {
  archiveOrDeleteProductAction,
  createProductAction,
  updateProductAction,
} from "@/app/actions/product";
import type { ActionState } from "@/app/actions/auth";
import { FormAlert } from "@/components/ui/FormAlert";
import { formatQuantity, formatRupiah } from "@/lib/validation/product";
import type { CategoryRecord, ProductRecord } from "@/types/database";

const INITIAL_STATE: ActionState = {};

export function ProductManager({
  products,
  categories,
  totalCount,
  page,
  totalPages,
  searchQuery,
  selectedCategoryId,
  selectedStatus,
}: {
  products: ProductRecord[];
  categories: Pick<CategoryRecord, "id" | "name">[];
  totalCount: number;
  page: number;
  totalPages: number;
  searchQuery: string;
  selectedCategoryId: string;
  selectedStatus: string;
}) {
  const [createState, createAction, createPending] = useActionState(
    createProductAction,
    INITIAL_STATE
  );
  const [updateState, updateAction, updatePending] = useActionState(
    updateProductAction,
    INITIAL_STATE
  );
  const [archiveState, archiveAction, archivePending] = useActionState(
    archiveOrDeleteProductAction,
    INITIAL_STATE
  );

  const [showCreate, setShowCreate] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(
    null
  );

  const feedbackError =
    archiveState.error || updateState.error || createState.error;
  const feedbackSuccess =
    archiveState.success || updateState.success || createState.success;

  return (
    <div className="space-y-6">
      {(feedbackError || feedbackSuccess) && (
        <FormAlert error={feedbackError} success={feedbackSuccess} />
      )}

      {/* Toolbar Aksi & Pencarian Server-Side */}
      <section className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-700 tabular-nums-data">
            Total: <strong className="text-slate-900">{totalCount}</strong> produk
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setShowCreate((prev) => !prev);
            }}
            disabled={categories.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            {showCreate ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Tutup Form</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Produk</span>
              </>
            )}
          </button>
        </div>

        {categories.length === 0 && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">
            Anda belum memiliki kategori.{" "}
            <Link href="/kategori" className="font-semibold underline">
              Buat kategori terlebih dahulu
            </Link>{" "}
            sebelum menambah produk.
          </div>
        )}

        {/* Filter & Search Form (GET) */}
        <form
          method="GET"
          action="/produk"
          className="grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <div className="sm:col-span-5 relative">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              name="q"
              type="search"
              defaultValue={searchQuery}
              placeholder="Cari nama produk atau SKU..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 min-h-[44px] text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              name="kategori"
              defaultValue={selectedCategoryId}
              aria-label="Filter kategori"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[44px] text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              name="status"
              defaultValue={selectedStatus}
              aria-label="Filter status"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[44px] text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
              <option value="archived">Diarsipkan</option>
              <option value="all">Semua</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 min-h-[44px] text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Terapkan
            </button>
          </div>
        </form>
      </section>

      {/* Form Tambah Produk */}
      {showCreate && categories.length > 0 && (
        <section className="rounded-2xl bg-white p-5 border border-emerald-200 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Tambah Produk Baru
          </h2>
          <form
            action={createAction}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Produk <span className="text-rose-600">*</span>
              </label>
              <input
                name="name"
                type="text"
                required
                placeholder="Contoh: Beras Pandan Wangi 5 kg"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kode / SKU (Opsional)
              </label>
              <input
                name="sku"
                type="text"
                placeholder="Contoh: BRS-PW-5KG"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kategori <span className="text-rose-600">*</span>
              </label>
              <select
                name="categoryId"
                required
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm bg-white"
              >
                <option value="">Pilih kategori...</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Satuan <span className="text-rose-600">*</span>
              </label>
              <input
                name="unit"
                type="text"
                required
                placeholder="Contoh: pcs, kg, liter, dus"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Stok Awal (dicatat sebagai mutasi masuk)
              </label>
              <input
                name="initialStock"
                type="text"
                inputMode="decimal"
                defaultValue="0"
                placeholder="0 atau 0,5"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm tabular-nums-data"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Stok Minimum
              </label>
              <input
                name="minStock"
                type="text"
                inputMode="decimal"
                defaultValue="0"
                placeholder="0 atau 2,5"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm tabular-nums-data"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Harga Jual Rp (Opsional)
              </label>
              <input
                name="sellingPrice"
                type="text"
                inputMode="decimal"
                placeholder="Contoh: 75000"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm tabular-nums-data"
              />
            </div>

            <div className="flex items-center gap-2 pt-5">
              <input
                id="create-isActive"
                name="isActive"
                type="checkbox"
                defaultChecked
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <label
                htmlFor="create-isActive"
                className="text-sm text-slate-700"
              >
                Produk aktif dijual/dicatat
              </label>
            </div>

            <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
              <button
                type="submit"
                disabled={createPending}
                className="rounded-lg bg-emerald-600 px-5 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {createPending ? "Menyimpan..." : "Simpan Produk"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Form Ubah Produk */}
      {editingProduct && (
        <section className="rounded-2xl bg-white p-5 border border-slate-300 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Ubah Produk: {editingProduct.name}
            </h2>
            <button
              type="button"
              onClick={() => setEditingProduct(null)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Tutup form ubah"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <form
            action={async (fd) => {
              await updateAction(fd);
              setEditingProduct(null);
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <input type="hidden" name="id" value={editingProduct.id} />

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Produk <span className="text-rose-600">*</span>
              </label>
              <input
                name="name"
                type="text"
                required
                defaultValue={editingProduct.name}
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kode / SKU
              </label>
              <input
                name="sku"
                type="text"
                defaultValue={editingProduct.sku ?? ""}
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kategori <span className="text-rose-600">*</span>
              </label>
              <select
                name="categoryId"
                required
                defaultValue={editingProduct.category_id}
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm bg-white"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Satuan <span className="text-rose-600">*</span>
              </label>
              <input
                name="unit"
                type="text"
                required
                defaultValue={editingProduct.unit}
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Stok Minimum
              </label>
              <input
                name="minStock"
                type="text"
                inputMode="decimal"
                defaultValue={String(editingProduct.min_stock)}
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm tabular-nums-data"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Harga Jual Rp
              </label>
              <input
                name="sellingPrice"
                type="text"
                inputMode="decimal"
                defaultValue={
                  editingProduct.selling_price !== null
                    ? String(editingProduct.selling_price)
                    : ""
                }
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm tabular-nums-data"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                id="edit-isActive"
                name="isActive"
                type="checkbox"
                defaultChecked={editingProduct.is_active}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <label
                htmlFor="edit-isActive"
                className="text-sm text-slate-700"
              >
                Produk aktif
              </label>
            </div>

            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="submit"
                disabled={updatePending}
                className="rounded-lg bg-emerald-600 px-5 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {updatePending ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tabel / Daftar Produk */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {products.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Tidak ada produk yang cocok dengan filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Stok</th>
                  <th className="px-4 py-3 text-right">Min</th>
                  <th className="px-4 py-3 text-right">Harga</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((prod) => {
                  const isLow =
                    !prod.is_archived && prod.stock <= prod.min_stock;
                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {prod.name}
                        </p>
                        {prod.sku && (
                          <p className="text-xs font-mono text-slate-500">
                            {prod.sku}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {prod.categories?.name ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums-data">
                        <span
                          className={
                            isLow ? "text-amber-700" : "text-slate-900"
                          }
                        >
                          {formatQuantity(prod.stock)} {prod.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500 tabular-nums-data">
                        {formatQuantity(prod.min_stock)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700 tabular-nums-data">
                        {formatRupiah(prod.selling_price)}
                      </td>
                      <td className="px-4 py-3">
                        {prod.is_archived ? (
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            Diarsipkan
                          </span>
                        ) : prod.is_active ? (
                          <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            Aktif
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                            Nonaktif
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {!prod.is_archived && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowCreate(false);
                                  setEditingProduct(prod);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 min-h-[36px] text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Ubah</span>
                              </button>
                              <form action={archiveAction}>
                                <input
                                  type="hidden"
                                  name="id"
                                  value={prod.id}
                                />
                                <button
                                  type="submit"
                                  disabled={archivePending}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 min-h-[36px] text-xs font-medium text-rose-700 hover:bg-rose-50"
                                >
                                  <Archive
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Arsip/Hapus</span>
                                </button>
                              </form>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Server-Side */}
        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums-data">
              Halaman {page} dari {totalPages}
            </span>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/produk?q=${encodeURIComponent(searchQuery)}&kategori=${encodeURIComponent(selectedCategoryId)}&status=${encodeURIComponent(selectedStatus)}&halaman=${page - 1}`}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50"
                >
                  Sebelumnya
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/produk?q=${encodeURIComponent(searchQuery)}&kategori=${encodeURIComponent(selectedCategoryId)}&status=${encodeURIComponent(selectedStatus)}&halaman=${page + 1}`}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50"
                >
                  Berikutnya
                </Link>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
