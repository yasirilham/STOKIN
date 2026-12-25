import { redirect } from "next/navigation";
import { PosTerminal } from "@/components/pos/PosTerminal";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { getActiveProductsForStore } from "@/lib/queries/stock";

export const dynamic = "force-dynamic";

export default async function PosPage() {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(
    ctx.status,
    "/pos",
    ctx.license?.plan
  );
  if (redirectTo) redirect(redirectTo);
  if (!ctx.configured || !ctx.store) redirect("/status");

  const products = await getActiveProductsForStore(ctx.store.id);

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 mb-2">
          Paket Pro
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Kasir / Point of Sale (POS)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Catat transaksi penjualan, kurangi stok secara atomik, dan cetak struk
          thermal.
        </p>
      </div>

      <PosTerminal
        storeId={ctx.store.id}
        storeName={ctx.store.name}
        storeAddress={ctx.store.address}
        storePhone={ctx.store.phone}
        initialProducts={products}
      />
    </div>
  );
}
