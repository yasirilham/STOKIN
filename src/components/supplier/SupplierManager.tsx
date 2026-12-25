"use client";

import { useActionState, useState } from "react";
import { Pencil, Plus, Power, Search, X } from "lucide-react";
import {
  createSupplierAction,
  toggleSupplierStatusAction,
  updateSupplierAction,
} from "@/app/actions/supplier";
import type { ActionState } from "@/app/actions/auth";
import { FormAlert } from "@/components/ui/FormAlert";
import type { SupplierRecord } from "@/types/database";

const INITIAL_STATE: ActionState = {};

export function SupplierManager({
  suppliers,
  searchQuery,
  statusFilter,
}: {
  suppliers: SupplierRecord[];
  searchQuery: string;
  statusFilter: string;
}) {
  const [createState, createAction, createPending] = useActionState(
    createSupplierAction,
    INITIAL_STATE
  );
  const [updateState, updateAction, updatePending] = useActionState(
    updateSupplierAction,
    INITIAL_STATE
  );
  const [toggleState, toggleAction, togglePending] = useActionState(
    toggleSupplierStatusAction,
    INITIAL_STATE
  );

  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<SupplierRecord | null>(null);

  const feedbackError =
    toggleState.error || updateState.error || createState.error;
  const feedbackSuccess =
    toggleState.success || updateState.success || createState.success;

  return (
    <div className="space-y-6">
      {(feedbackError || feedbackSuccess) && (
        <FormAlert error={feedbackError} success={feedbackSuccess} />
      )}

      {/* Toolbar & Pencarian */}
      <section className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-700 tabular-nums-data">
            Menampilkan <strong className="text-slate-900">{suppliers.length}</strong>{" "}
            supplier
          </p>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setShowCreate((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            {showCreate ? (
              <>
                <X className="h-4 w-4" aria-hidden="true" />
                <span>Tutup Form</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Supplier</span>
              </>
            )}
          </button>
        </div>

        <form
          method="GET"
          action="/supplier"
          className="grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <div className="sm:col-span-7 relative">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              name="q"
              type="search"
              defaultValue={searchQuery}
              placeholder="Cari nama atau nomor kontak supplier..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 min-h-[42px] text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              name="status"
              defaultValue={statusFilter}
              aria-label="Filter status supplier"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[42px] text-sm"
            >
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
              <option value="all">Semua</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 min-h-[42px] text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cari
            </button>
          </div>
        </form>
      </section>

      {/* Form Tambah Supplier */}
      {showCreate && (
        <section className="rounded-2xl bg-white p-5 border border-emerald-200 shadow-sm space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Tambah Supplier Baru
          </h2>
          <form
            action={createAction}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Supplier <span className="text-rose-600">*</span>
              </label>
              <input
                name="name"
                type="text"
                required
                placeholder="Contoh: PT Sumber Makmur"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kontak / WhatsApp <span className="text-rose-600">*</span>
              </label>
              <input
                name="phone"
                type="tel"
                required
                placeholder="Contoh: 081234567890"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat (Opsional)
              </label>
              <input
                name="address"
                type="text"
                placeholder="Contoh: Jl. Ahmad Yani No. 45"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan (Opsional)
              </label>
              <input
                name="notes"
                type="text"
                placeholder="Contoh: Kirim setiap Senin & Kamis"
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={createPending}
                className="rounded-lg bg-emerald-600 px-5 min-h-[44px] text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {createPending ? "Menyimpan..." : "Simpan Supplier"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Form Ubah Supplier */}
      {editing && (
        <section className="rounded-2xl bg-white p-5 border border-slate-300 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Ubah Supplier: {editing.name}
            </h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Tutup form ubah"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <form
            action={async (fd) => {
              await updateAction(fd);
              setEditing(null);
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <input type="hidden" name="id" value={editing.id} />

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Supplier <span className="text-rose-600">*</span>
              </label>
              <input
                name="name"
                type="text"
                required
                defaultValue={editing.name}
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kontak / WhatsApp <span className="text-rose-600">*</span>
              </label>
              <input
                name="phone"
                type="tel"
                required
                defaultValue={editing.phone}
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat (Opsional)
              </label>
              <input
                name="address"
                type="text"
                defaultValue={editing.address ?? ""}
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan (Opsional)
              </label>
              <input
                name="notes"
                type="text"
                defaultValue={editing.notes ?? ""}
                className="w-full rounded-lg border border-slate-300 px-3 min-h-[42px] text-sm"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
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

      {/* Daftar Supplier */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {suppliers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada data supplier untuk filter saat ini.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {suppliers.map((sup) => (
              <li
                key={sup.id}
                className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {sup.name}
                    </p>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        sup.is_active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {sup.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">Kontak: {sup.phone}</p>
                  {sup.address && (
                    <p className="text-xs text-slate-500">{sup.address}</p>
                  )}
                  {sup.notes && (
                    <p className="text-xs text-slate-500 italic">{sup.notes}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreate(false);
                      setEditing(sup);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 min-h-[38px] text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ubah</span>
                  </button>

                  <form action={toggleAction}>
                    <input type="hidden" name="id" value={sup.id} />
                    <input
                      type="hidden"
                      name="nextActive"
                      value={sup.is_active ? "false" : "true"}
                    />
                    <button
                      type="submit"
                      disabled={togglePending}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 min-h-[38px] text-xs font-medium ${
                        sup.is_active
                          ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                          : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{sup.is_active ? "Nonaktifkan" : "Aktifkan"}</span>
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
