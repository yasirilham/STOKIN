import Link from "next/link";
import { redirect } from "next/navigation";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatQuantity, formatRupiah } from "@/lib/validation/product";
import { isLowStock } from "@/lib/validation/stock";
import type { CategoryRecord, ProductRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function InventoryReportPage({
  searchParams,
}: {
  searchParams: Promise<{
    kategori?: string;
    dari?: string;
    sampai?: string;
  }>;
}) {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(ctx.status, "/laporan");
  if (redirectTo) redirect(redirectTo);
  if (!ctx.configured || !ctx.store) redirect("/status");

  const params = await searchParams;
  const selectedCategoryId = (params.kategori ?? "").trim();
  const dateFrom = (params.dari ?? "").trim();
  const dateTo = (params.sampai ?? "").trim();

  const supabase = await createSupabaseServerClient();

  const { data: categories } = await supabase
    .from("categories")
    .select("id, name")
    .eq("store_id", ctx.store.id)
    .order("name", { ascending: true })
    .returns<Pick<CategoryRecord, "id" | "name">[]>();

  let productQuery = supabase
    .from("products")
    .select("*, categories(id, name)")
    .eq("store_id", ctx.store.id)
    .eq("is_archived", false)
    .order("name", { ascending: true });

  if (selectedCategoryId) {
    productQuery = productQuery.eq("category_id", selectedCategoryId);
  }

  const { data: products } = await productQuery.returns<ProductRecord[]>();
  const list = products ?? [];

  let movementQuery = supabase
    .from("stock_movements")
    .select("movement_type, quantity")
    .eq("store_id", ctx.store.id);

  if (dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
    movementQuery = movementQuery.gte("occurred_at", `${dateFrom}T00:00:00+07:00`);
  }
  if (dateTo && /^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    movementQuery = movementQuery.lte("occurred_at", `${dateTo}T23:59:59+07:00`);
  }

  const { data: movementSummaryRows } = await movementQuery;
  const summary = { inCount: 0, outCount: 0, adjCount: 0 };
  (movementSummaryRows ?? []).forEach((row) => {
    if (row.movement_type === "in") summary.inCount += 1;
    else if (row.movement_type === "out") summary.outCount += 1;
    else if (row.movement_type === "adjustment") summary.adjCount += 1;
  });

  const totalLowStock = list.filter((p) =>
    isLowStock(p.stock, p.min_stock)
  ).length;
  const totalEstimatedValue = list.reduce((acc, item) => {
    if (item.selling_price === null) return acc;
    return acc + Number(item.stock) * Number(item.selling_price);
  }, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Laporan Persediaan Barang
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan stok barang dan aktivitas mutasi toko{" "}
            <strong>{ctx.store.name}</strong>.
          </p>
        </div>
        <Link
          href="/riwayat-stok"
          className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3.5 min-h-[40px] text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Detail Riwayat Mutasi
        </Link>
      </div>

      {/* Filter Laporan */}
      <section className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200 shadow-sm">
        <form
          method="GET"
          action="/laporan"
          className="grid grid-cols-1 sm:grid-cols-12 gap-3"
        >
          <div className="sm:col-span-4">
            <select
              name="kategori"
              defaultValue={selectedCategoryId}
              aria-label="Filter kategori laporan"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[42px] text-sm"
            >
              <option value="">Semua Kategori</option>
              {(categories ?? []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <input
              name="dari"
              type="date"
              defaultValue={dateFrom}
              aria-label="Periode mulai"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 min-h-[42px] text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <input
              name="sampai"
              type="date"
              defaultValue={dateTo}
              aria-label="Periode akhir"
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

      {/* Ringkasan Laporan */}
      <section className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm">
          <p className="text-xs text-slate-500">Jumlah Jenis Barang</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums-data">
            {list.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm">
          <p className="text-xs text-slate-500">Stok Menipis / Habis</p>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums-data">
            {totalLowStock}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm">
          <p className="text-xs text-slate-500">Mutasi Periode Ini</p>
          <p className="mt-1 text-sm font-semibold text-slate-900 tabular-nums-data">
            {summary.inCount} masuk • {summary.outCount} keluar •{" "}
            {summary.adjCount} koreksi
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 border border-slate-200 shadow-sm">
          <p className="text-xs text-slate-500">Estimasi Nilai Jual</p>
          <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums-data">
            {formatRupiah(totalEstimatedValue)}
          </p>
        </div>
      </section>

      {/* Tabel Laporan Stok Barang */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {list.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada data barang untuk ditampilkan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Stok</th>
                  <th className="px-4 py-3 text-right">Minimum</th>
                  <th className="px-4 py-3 text-right">Harga Jual</th>
                  <th className="px-4 py-3">Kondisi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((prod) => {
                  const low = isLowStock(prod.stock, prod.min_stock);
                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {prod.name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {prod.categories?.name ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums-data">
                        {formatQuantity(prod.stock)} {prod.unit}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500 tabular-nums-data">
                        {formatQuantity(prod.min_stock)} {prod.unit}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700 tabular-nums-data">
                        {formatRupiah(prod.selling_price)}
                      </td>
                      <td className="px-4 py-3">
                        {prod.stock <= 0 ? (
                          <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                            Habis
                          </span>
                        ) : low ? (
                          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                            Menipis
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            Aman
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
