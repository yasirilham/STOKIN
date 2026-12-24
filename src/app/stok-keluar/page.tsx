import { redirect } from "next/navigation";
import { StockMovementForm } from "@/components/stock/StockMovementForm";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { getActiveProductsForStore } from "@/lib/queries/stock";
import { getTodayJakartaDateString } from "@/lib/validation/stock";

export const dynamic = "force-dynamic";

export default async function StockOutPage({
  searchParams,
}: {
  searchParams: Promise<{ produk?: string }>;
}) {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(ctx.status, "/stok-keluar");
  if (redirectTo) redirect(redirectTo);
  if (!ctx.configured || !ctx.store) redirect("/status");

  const params = await searchParams;
  const products = await getActiveProductsForStore(ctx.store.id);

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Stok Keluar
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Catat pengurangan stok barang. Permintaan melebihi stok tersedia akan
          ditolak otomatis.
        </p>
      </div>

      <StockMovementForm
        mode="out"
        storeId={ctx.store.id}
        products={products}
        defaultDate={getTodayJakartaDateString()}
        initialProductId={params.produk}
      />
    </div>
  );
}
