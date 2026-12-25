import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  ClipboardList,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Truck,
} from "lucide-react";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatQuantity } from "@/lib/validation/product";
import {
  getTodayJakartaDateString,
  isLowStock,
} from "@/lib/validation/stock";
import type { ProductRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(ctx.status, "/dashboard");
  if (redirectTo) redirect(redirectTo);
  if (!ctx.configured || !ctx.store) redirect("/status");

  const supabase = await createSupabaseServerClient();

  const { data: products } = await supabase
    .from("products")
    .select("id, name, sku, unit, stock, min_stock, is_active, is_archived")
    .eq("store_id", ctx.store.id)
    .returns<
      Pick<
        ProductRecord,
        | "id"
        | "name"
        | "sku"
        | "unit"
        | "stock"
        | "min_stock"
        | "is_active"
        | "is_archived"
      >[]
    >();

  const allProducts = products ?? [];
  const activeProducts = allProducts.filter(
    (p) => !p.is_archived && p.is_active
  );
  const lowStockProducts = activeProducts
    .filter((p) => isLowStock(p.stock, p.min_stock))
    .sort((a, b) => a.stock - b.stock);

  const todayJakarta = getTodayJakartaDateString();
  const todayStartIso = `${todayJakarta}T00:00:00+07:00`;

  const { count: todayMovementsCount } = await supabase
    .from("stock_movements")
    .select("id", { count: "exact", head: true })
    .eq("store_id", ctx.store.id)
    .gte("occurred_at", todayStartIso);

  const isPro = ctx.license?.plan === "pro";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Dashboard Persediaan
            </h1>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-emerald-700">
              {ctx.license?.plan ?? "basic"}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan stok toko <strong>{ctx.store.name}</strong>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isPro && (
            <Link
              href="/pos"
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 min-h-[42px] text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Receipt className="h-4 w-4" aria-hidden="true" />
              <span>POS Kasir</span>
            </Link>
          )}
          <Link
            href="/stok-masuk"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 min-h-[42px] text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
            <span>Stok Masuk</span>
          </Link>
          <Link
            href="/stok-keluar"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 min-h-[42px] text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowUpFromLine className="h-4 w-4" aria-hidden="true" />
            <span>Stok Keluar</span>
          </Link>
        </div>
      </div>

      {/* Ringkasan Angka Utama */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Produk Aktif
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums-data">
            {activeProducts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Total terdaftar: {allProducts.length} produk
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Perlu Restok (≤ Min)
          </p>
          <p
            className={`mt-2 text-3xl font-bold tabular-nums-data ${
              lowStockProducts.length > 0 ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {lowStockProducts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {lowStockProducts.length > 0
              ? "Segera periksa stok menipis"
              : "Semua stok di atas batas minimum"}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Mutasi Hari Ini
          </p>
          <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums-data">
            {todayMovementsCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Stok masuk &amp; stok keluar
          </p>
        </div>
      </section>

      {/* Daftar Stok Menipis */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className={`h-4 w-4 ${
                lowStockProducts.length > 0
                  ? "text-amber-600"
                  : "text-slate-400"
              }`}
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-slate-900">
              Produk Stok Menipis / Habis
            </h2>
          </div>
          <Link
            href="/stok-minimum"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            <span>Lihat semua</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {lowStockProducts.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            Tidak ada produk dengan stok di bawah atau sama dengan batas minimum.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {lowStockProducts.slice(0, 8).map((prod) => (
              <li
                key={prod.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {prod.name}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums-data">
                    Sisa:{" "}
                    <strong className="text-amber-700">
                      {formatQuantity(prod.stock)} {prod.unit}
                    </strong>{" "}
                    (Minimum: {formatQuantity(prod.min_stock)} {prod.unit})
                  </p>
                </div>
                <Link
                  href={`/stok-masuk?produk=${encodeURIComponent(prod.id)}`}
                  className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 min-h-[36px] text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  + Stok Masuk
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Pintasan Operasional */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {isPro && (
          <>
            <Link
              href="/supplier"
              className="rounded-xl bg-white p-4 border border-slate-200 hover:border-emerald-300 flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <Truck
                  className="h-5 w-5 text-emerald-700"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Kelola Supplier
                  </p>
                  <p className="text-xs text-slate-500">
                    Daftar pemasok barang toko (Pro)
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>

            <Link
              href="/pembelian"
              className="rounded-xl bg-white p-4 border border-slate-200 hover:border-emerald-300 flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <ShoppingCart
                  className="h-5 w-5 text-emerald-700"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Pembelian Supplier
                  </p>
                  <p className="text-xs text-slate-500">
                    Catat kulakan &amp; tambah stok otomatis (Pro)
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>

            <Link
              href="/laporan-penjualan"
              className="rounded-xl bg-white p-4 border border-slate-200 hover:border-emerald-300 flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-3">
                <TrendingUp
                  className="h-5 w-5 text-emerald-700"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Laporan Penjualan
                  </p>
                  <p className="text-xs text-slate-500">
                    Omzet POS, cetak ulang struk &amp; retur (Pro)
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </Link>
          </>
        )}

        <Link
          href="/laporan"
          className="rounded-xl bg-white p-4 border border-slate-200 hover:border-emerald-300 flex items-center justify-between transition-colors"
        >
          <div className="flex items-center gap-3">
            <ClipboardList
              className="h-5 w-5 text-emerald-700"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Laporan Persediaan
              </p>
              <p className="text-xs text-slate-500">
                Rekap stok barang dan pergerakan periode
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
