import { redirect } from "next/navigation";
import { ProductManager } from "@/components/product/ProductManager";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { CategoryRecord, ProductRecord } from "@/types/database";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    kategori?: string;
    status?: string;
    halaman?: string;
  }>;
}) {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(ctx.status, "/produk");
  if (redirectTo) {
    redirect(redirectTo);
  }

  if (!ctx.configured || !ctx.store) {
    redirect("/status");
  }

  const params = await searchParams;
  const searchQuery = (params.q ?? "").trim();
  const selectedCategoryId = (params.kategori ?? "").trim();
  const selectedStatus = params.status ?? "active";
  const page = Math.max(1, Number.parseInt(params.halaman ?? "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const supabase = await createSupabaseServerClient();

  const { data: categories } = await supabase
    .from("categories")
    .select("id, name")
    .eq("store_id", ctx.store.id)
    .order("name", { ascending: true })
    .returns<Pick<CategoryRecord, "id" | "name">[]>();

  let query = supabase
    .from("products")
    .select("*, categories(id, name)", { count: "exact" })
    .eq("store_id", ctx.store.id);

  if (searchQuery) {
    query = query.or(
      `name.ilike.%${searchQuery}%,sku.ilike.%${searchQuery}%`
    );
  }

  if (selectedCategoryId) {
    query = query.eq("category_id", selectedCategoryId);
  }

  if (selectedStatus === "active") {
    query = query.eq("is_archived", false).eq("is_active", true);
  } else if (selectedStatus === "inactive") {
    query = query.eq("is_archived", false).eq("is_active", false);
  } else if (selectedStatus === "archived") {
    query = query.eq("is_archived", true);
  }

  const { data: products, count } = await query
    .order("name", { ascending: true })
    .range(from, to)
    .returns<ProductRecord[]>();

  const totalCount = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Daftar Produk
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelola data barang, satuan, stok awal, stok minimum, dan status
          produk.
        </p>
      </div>

      <ProductManager
        products={products ?? []}
        categories={categories ?? []}
        totalCount={totalCount}
        page={page}
        totalPages={totalPages}
        searchQuery={searchQuery}
        selectedCategoryId={selectedCategoryId}
        selectedStatus={selectedStatus}
      />
    </div>
  );
}
