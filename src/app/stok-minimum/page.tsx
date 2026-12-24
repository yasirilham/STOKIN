import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatQuantity } from "@/lib/validation/product";
import { isLowStock } from "@/lib/validation/stock";
import type { ProductRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function MinimumStockPage() {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(ctx.status, "/stok-minimum");
  if (redirectTo) redirect(redirectTo);
  if (!ctx.configured || !ctx.store) redirect("/status");

  const supabase = await createSupabaseServerClient();
  const { data: products } = await supabase
    .from("products")
    .select("id, name, sku, unit, stock, min_stock, categories(id, name)")
    .eq("store_id", ctx.store.id)
    .eq("is_archived", false)
    .eq("is_active", true)
    .order("stock", { ascending: true })
    .returns<ProductRecord[]>();

  const lowStockList = (products ?? []).filter((p) =>
    isLowStock(p.stock, p.min_stock)
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Daftar Stok Minimum
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Produk aktif yang stoknya sudah mencapai atau berada di bawah batas
          minimum (stok ≤ stok minimum).
        </p>
      </div>

      <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        {lowStockList.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <CheckCircle2
              className="h-8 w-8 text-emerald-600 mx-auto"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-slate-900">
              Semua stok produk aman
            </p>
            <p className="text-xs text-slate-500">
              Tidak ada produk yang menyentuh batas stok minimum saat ini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Produk</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Stok Saat Ini</th>
                  <th className="px-4 py-3 text-right">Batas Minimum</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lowStockList.map((prod) => (
                  <tr key={prod.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{prod.name}</p>
                      {prod.sku && (
                        <p className="text-xs font-mono text-slate-500">
                          {prod.sku}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {prod.categories?.name ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums-data text-amber-700">
                      {formatQuantity(prod.stock)} {prod.unit}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600 tabular-nums-data">
                      {formatQuantity(prod.min_stock)} {prod.unit}
                    </td>
                    <td className="px-4 py-3">
                      {prod.stock <= 0 ? (
                        <span className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                          Habis
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                          Menipis
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/stok-masuk?produk=${encodeURIComponent(prod.id)}`}
                        className="inline-flex items-center rounded-lg bg-emerald-600 px-3 min-h-[36px] text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Catat Stok Masuk
                      </Link>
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
