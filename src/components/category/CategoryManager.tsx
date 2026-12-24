"use client";

import { useActionState, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import {
  createCategoryAction,
  deleteCategoryAction,
  updateCategoryAction,
} from "@/app/actions/category";
import type { ActionState } from "@/app/actions/auth";
import { FormAlert } from "@/components/ui/FormAlert";

export interface CategoryWithCount {
  id: string;
  name: string;
  productCount: number;
}

const INITIAL_STATE: ActionState = {};

export function CategoryManager({
  categories,
}: {
  categories: CategoryWithCount[];
}) {
  const [createState, createAction, createPending] = useActionState(
    createCategoryAction,
    INITIAL_STATE
  );
  const [updateState, updateAction, updatePending] = useActionState(
    updateCategoryAction,
    INITIAL_STATE
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteCategoryAction,
    INITIAL_STATE
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  const activeAlert =
    deleteState.error ||
    updateState.error ||
    createState.error ||
    deleteState.success ||
    updateState.success ||
    createState.success;

  const isError = Boolean(
    deleteState.error || updateState.error || createState.error
  );

  return (
    <div className="space-y-6">
      {activeAlert && (
        <FormAlert
          error={isError ? activeAlert : undefined}
          success={!isError ? activeAlert : undefined}
        />
      )}

      {/* Form Tambah Kategori */}
      <section className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Tambah Kategori Baru
        </h2>
        <form action={createAction} className="flex flex-col sm:flex-row gap-3">
          <input
            name="name"
            type="text"
            required
            placeholder="Contoh: Beras & Sembako, Minuman, Sabun"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 min-h-[44px] text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
          <button
            type="submit"
            disabled={createPending}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{createPending ? "Menyimpan..." : "Tambah Kategori"}</span>
          </button>
        </form>
      </section>

      {/* Daftar Kategori */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Daftar Kategori ({categories.length})
          </h2>
        </div>

        {categories.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada kategori. Tambahkan kategori pertama untuk mulai mencatat
            produk.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {categories.map((cat) => {
              const isEditing = editingId === cat.id;

              return (
                <li
                  key={cat.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  {isEditing ? (
                    <form
                      action={async (fd) => {
                        await updateAction(fd);
                        setEditingId(null);
                      }}
                      className="flex-1 flex flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="id" value={cat.id} />
                      <input
                        name="name"
                        type="text"
                        required
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="flex-1 min-w-[180px] rounded-lg border border-slate-300 px-3 min-h-[40px] text-sm"
                      />
                      <button
                        type="submit"
                        disabled={updatePending}
                        className="rounded-lg bg-emerald-600 px-3.5 min-h-[40px] text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center justify-center rounded-lg border border-slate-300 min-h-[40px] min-w-[40px] text-slate-600 hover:bg-slate-100"
                        aria-label="Batal ubah"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {cat.name}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums-data">
                          {cat.productCount} produk
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(cat.id);
                            setEditingName(cat.name);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 min-h-[40px] text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ubah</span>
                        </button>

                        <form action={deleteAction}>
                          <input type="hidden" name="id" value={cat.id} />
                          <button
                            type="submit"
                            disabled={deletePending}
                            title={
                              cat.productCount > 0
                                ? "Kategori masih digunakan produk"
                                : "Hapus kategori"
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 min-h-[40px] text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        </form>
                      </div>
                    </>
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
