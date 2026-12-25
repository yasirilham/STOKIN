import { redirect } from "next/navigation";
import { SupplierManager } from "@/components/supplier/SupplierManager";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SupplierRecord } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(
    ctx.status,
    "/supplier",
    ctx.license?.plan
  );
  if (redirectTo) redirect(redirectTo);
  if (!ctx.configured || !ctx.store) redirect("/status");

  const params = await searchParams;
  const searchQuery = (params.q ?? "").trim();
  const statusFilter = params.status ?? "active";

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("suppliers")
    .select("*")
    .eq("store_id", ctx.store.id);

  if (searchQuery) {
    query = query.or(
      `name.ilike.%${searchQuery}%,phone.ilike.%${searchQuery}%`
    );
  }

  if (statusFilter === "active") {
    query = query.eq("is_active", true);
  } else if (statusFilter === "inactive") {
    query = query.eq("is_active", false);
  }

  const { data: suppliers } = await query
    .order("name", { ascending: true })
    .returns<SupplierRecord[]>();

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 mb-2">
          Paket Pro
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Daftar Supplier
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola pemasok barang toko. Nama dan kontak wajib diisi.
        </p>
      </div>

      <SupplierManager
        suppliers={suppliers ?? []}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
      />
    </div>
  );
}
