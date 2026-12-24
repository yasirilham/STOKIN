import { redirect } from "next/navigation";
import {
  CategoryManager,
  type CategoryWithCount,
} from "@/components/category/CategoryManager";
import { resolveAccessRedirect } from "@/lib/auth/access";
import { getAccountContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const ctx = await getAccountContext();
  const redirectTo = resolveAccessRedirect(ctx.status, "/kategori");
  if (redirectTo) {
    redirect(redirectTo);
  }

  if (!ctx.configured || !ctx.store) {
    redirect("/status");
  }

  const supabase = await createSupabaseServerClient();

  const { data: categories } = await supabase
    .from("categories")
    .select("id, name")
    .eq("store_id", ctx.store.id)
    .order("name", { ascending: true });

  const { data: products } = await supabase
    .from("products")
    .select("category_id")
    .eq("store_id", ctx.store.id);

  const countMap = new Map<string, number>();
  (products ?? []).forEach((p) => {
    countMap.set(p.category_id, (countMap.get(p.category_id) ?? 0) + 1);
  });

  const items: CategoryWithCount[] = (categories ?? []).map((cat) => ({
    id: cat.id,
    name: cat.name,
    productCount: countMap.get(cat.id) ?? 0,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Kategori Produk
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Kelompokkan barang toko agar mudah dicari dan dikelola. Kategori yang
          masih dipakai produk tidak dapat dihapus.
        </p>
      </div>

      <CategoryManager categories={items} />
    </div>
  );
}
