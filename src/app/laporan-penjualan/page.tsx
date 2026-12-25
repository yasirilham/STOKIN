import { redirect } from "next/navigation";
import {
  SalesReportManager,
  type SaleWithItems,
} from "@/components/pos/SalesReportManager";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { summarizeSalesReport } from "@/lib/validation/pos";

export const dynamic = "force-dynamic";

export default async function SalesReportPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    jenis?: string;
    dari?: string;
    sampai?: string;
  }>;
}) {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(
    ctx.status,
    "/laporan-penjualan",
    ctx.license?.plan
  );
  if (redirectTo) redirect(redirectTo);
  if (!ctx.configured || !ctx.store) redirect("/status");

  const params = await searchParams;
  const searchQuery = (params.q ?? "").trim();
  const typeFilter = params.jenis ?? "all";
  const dateFrom = (params.dari ?? "").trim();
  const dateTo = (params.sampai ?? "").trim();

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("sales")
    .select("*, sale_items(*)")
    .eq("store_id", ctx.store.id);

  if (typeFilter === "sale" || typeFilter === "return") {
    query = query.eq("sale_type", typeFilter);
  }
  if (dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
    query = query.gte("sold_at", `${dateFrom}T00:00:00+07:00`);
  }
  if (dateTo && /^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
    query = query.lte("sold_at", `${dateTo}T23:59:59+07:00`);
  }
  if (searchQuery) {
    query = query.or(
      `sale_number.ilike.%${searchQuery}%,notes.ilike.%${searchQuery}%`
    );
  }

  const { data: sales } = await query
    .order("sold_at", { ascending: false })
    .limit(50)
    .returns<SaleWithItems[]>();

  const rows = sales ?? [];
  const summary = summarizeSalesReport(rows);

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 mb-2">
          Paket Pro
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Laporan Penjualan &amp; Retur
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Rekap transaksi POS, cetak ulang struk, dan pembatalan/retur yang
          otomatis mengembalikan stok.
        </p>
      </div>

      <SalesReportManager
        storeName={ctx.store.name}
        storeAddress={ctx.store.address}
        storePhone={ctx.store.phone}
        sales={rows}
        summary={summary}
        searchQuery={searchQuery}
        typeFilter={typeFilter}
        dateFrom={dateFrom}
        dateTo={dateTo}
      />
    </div>
  );
}
