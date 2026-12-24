import { redirect } from "next/navigation";
import { SyncStatusManager } from "@/components/offline/SyncStatusManager";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function SyncStatusPage() {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(ctx.status, "/status-sinkronisasi");
  if (redirectTo) redirect(redirectTo);
  if (!ctx.configured || !ctx.store) redirect("/status");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Status Sinkronisasi Offline
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pantau antrean transaksi stok masuk/keluar yang dicatat saat offline
          dan selesaikan konflik jika ada perbedaan stok server.
        </p>
      </div>

      <SyncStatusManager storeId={ctx.store.id} />
    </div>
  );
}
