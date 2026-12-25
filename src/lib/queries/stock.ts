import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { MovementType } from "@/types/database";

export interface SelectableProduct {
  id: string;
  name: string;
  sku: string | null;
  unit: string;
  stock: number;
  min_stock: number;
  selling_price?: number | null;
}

export interface MovementHistoryRow {
  id: string;
  movement_number: string;
  movement_type: MovementType;
  quantity: number;
  unit: string;
  stock_before: number;
  stock_after: number;
  occurred_at: string;
  notes: string | null;
  products: { id: string; name: string; sku: string | null } | null;
}

export async function getActiveProductsForStore(
  storeId: string
): Promise<SelectableProduct[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("products")
    .select("id, name, sku, unit, stock, min_stock, selling_price")
    .eq("store_id", storeId)
    .eq("is_archived", false)
    .eq("is_active", true)
    .order("name", { ascending: true })
    .returns<SelectableProduct[]>();

  return data ?? [];
}
