import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import type { MovementHistoryRow } from "@/lib/queries/stock";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatQuantity } from "@/lib/validation/product";
import { formatJakartaDateTime } from "@/lib/validation/stock";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

function MovementBadge({ type }: { type: "in" | "out" | "adjustment" }) {
  if (type === "in") {
    return (
      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
        Masuk
      </span>
    );
  }
  if (type === "out") {
    return (
      <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
        Keluar
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
      Penyesuaian
    </span>
  );
}

export default async function StockHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    jenis?: string;
    dari?: string;
    sampai?: string;
    halaman?: string;
  }>;
}) {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(ctx.status, "/riwayat-stok");
  if (redirectTo) redirect(redirectTo);
  if (!ctx.configured || !ctx.store) redirect("/status");

  const params = await searchParams;
  const searchQuery = (params.q ?? "").trim();
  const movementType = params.jenis ?? "";
  const dateFrom = (params.dari ?? "").trim();
  const dateTo = (params.sampai ?? "").trim();
  const page = Math.max(1, Number.parseInt(params.halaman ?? "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createSupabaseServerClient();

  let matchedProductIds: string[] | null = null;
  if (searchQuery) {
    const { data: matchedProducts } = await supabase
      .from("products")
      .select("id")
      .eq("store_id", ctx.store.id)
      .or(`name.ilike.%${searchQuery}%,sku.ilike.%${searchQuery}%`);
    matchedProductIds = (matchedProducts ?? []).map((p) => p.id);
  }

  let query = supabase
    .from("stock_movements")
    .select(
      "id, movement_number, movement_type, quantity, unit, stock_before, stock_after, occurred_at, notes, products(id, name, sku)",
      { count: "exact" }
    )
    .eq("store_id", ctx.store.id);

  if (movementType === "in" || movementType === "out" || movementType === "adjustment") {
    query = query.eq("movement_type", movementType);
  }

  if (dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
    query = query.gte("occurred_at", `${dateFrom}T00:00:00+07:00`);
  }

  if (dateTo && /^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    query = query.lte("occurred_at", `${dateTo}T23:59:59+07:00`);
  }

  if (searchQuery) {
    if (matchedProductIds && matchedProductIds.length > 0) {
      query = query.or(
        `movement_number.ilike.%${searchQuery}%,notes.ilike.%${searchQuery}%,product_id.in.(${matchedProductIds.join(",")})`
      );
    } else {
      query = query.or(
        `movement_number.ilike.%${searchQuery}%,notes.ilike.%${searchQuery}%`
      );
    }
  }

  const { data: movements, count } = await query
    .order("occurred_at", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, to)
    .returns<MovementHistoryRow[]>();

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Riwayat Pergerakan Stok
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Catatan mutasi bersifat permanen dan tidak dapat diubah atau dihapus.
        </p>
      </div>

      {/* Filter Server-Side */}
      <section className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200 shadow-sm">
        <form
          method="GET"
          action="/riwayat-stok"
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
              placeholder="No. transaksi, produk, keterangan..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 min-h-[42px] text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <select
              name="jenis"
              defaultValue={movementType}
              aria-label="Filter jenis mutasi"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[42px] text-sm"
            >
              <option value="">Semua Jenis</option>
              <option value="in">Stok Masuk</option>
              <option value="out">Stok Keluar</option>
              <option value="adjustment">Penyesuaian</option>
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
              Filter
            </button>
          </div>
        </form>
      </section>

      {/* Tabel Riwayat */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {!movements || movements.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada data mutasi stok untuk filter yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">No. Transaksi</th>
                  <th className="px-4 py-3">Waktu (WIB)</th>
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  <th className="px-4 py-3 text-right">Stok</th>
                  <th className="px-4 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((item) => {
                  const qtyDisplay =
                    item.movement_type === "in"
                      ? `+${formatQuantity(item.quantity)}`
                      : item.movement_type === "out"
                        ? `-${formatQuantity(item.quantity)}`
                        : item.quantity > 0
                          ? `+${formatQuantity(item.quantity)}`
                          : formatQuantity(item.quantity);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {item.movement_number}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatJakartaDateTime(item.occurred_at)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {item.products?.name ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <MovementBadge type={item.movement_type} />
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums-data whitespace-nowrap">
                        {qtyDisplay} {item.unit}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-600 tabular-nums-data whitespace-nowrap">
                        {formatQuantity(item.stock_before)} →{" "}
                        <strong className="text-slate-900">
                          {formatQuantity(item.stock_after)}
                        </strong>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {item.notes || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums-data">
              Halaman {page} dari {totalPages} ({totalCount} mutasi)
            </span>
            <div className="flex gap-2">
              {page > 1 && (
                <Link
                  href={`/riwayat-stok?q=${encodeURIComponent(searchQuery)}&jenis=${encodeURIComponent(movementType)}&dari=${encodeURIComponent(dateFrom)}&sampai=${encodeURIComponent(dateTo)}&halaman=${page - 1}`}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-50"
                >
                  Sebelumnya
                </Link>
              )}
              {page < totalPages && (
                <Link
                  href={`/riwayat-stok?q=${encodeURIComponent(searchQuery)}&jenis=${encodeURIComponent(movementType)}&dari=${encodeURIComponent(dateFrom)}&sampai=${encodeURIComponent(dateTo)}&halaman=${page + 1}`}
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
