import { redirect } from "next/navigation";
import { PurchaseManager } from "@/components/purchase/PurchaseManager";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { getActiveProductsForStore } from "@/lib/queries/stock";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getTodayJakartaDateString } from "@/lib/validation/stock";
import type { PurchaseRecord, SupplierRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function PurchasesPage() {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(
    ctx.status,
    "/pembelian",
    ctx.license?.plan
  );
  if (redirectTo) redirect(redirectTo);
  if (!ctx.configured || !ctx.store) redirect("/status");

  const supabase = await createSupabaseServerClient();

  const [{ data: suppliers }, products, { data: recentPurchases }] =
    await Promise.all([
      supabase
        .from("suppliers")
        .select("id, name, phone")
        .eq("store_id", ctx.store.id)
        .eq("is_active", true)
        .order("name", { ascending: true })
        .returns<Pick<SupplierRecord, "id" | "name" | "phone">[]>(),
      getActiveProductsForStore(ctx.store.id),
      supabase
        .from("purchases")
        .select("*, suppliers(id, name)")
        .eq("store_id", ctx.store.id)
        .order("purchased_at", { ascending: false })
        .limit(20)
        .returns<PurchaseRecord[]>(),
    ]);

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 mb-2">
          Paket Pro
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Pembelian dari Supplier
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pencatatan pembelian barang dari supplier otomatis menambah stok dan
          tercatat di riwayat stok.
        </p>
      </div>

      <PurchaseManager
        suppliers={suppliers ?? []}
        products={products}
        recentPurchases={recentPurchases ?? []}
        defaultDate={getTodayJakartaDateString()}
      />
    </div>
  );
}
