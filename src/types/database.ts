export type LicensePlan = "basic" | "pro";
export type LicenseStatus = "unused" | "active" | "revoked";
export type MovementType = "in" | "out" | "adjustment";

export interface ProfileRecord {
  id: string;
  email: string;
  full_name: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoreRecord {
  id: string;
  owner_id: string;
  name: string;
  address: string | null;
  phone: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface LicenseRecord {
  id: string;
  code: string;
  plan: LicensePlan;
  status: LicenseStatus;
  store_id: string | null;
  activated_by: string | null;
  activated_at: string | null;
  created_at: string;
}

export interface CategoryRecord {
  id: string;
  store_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface ProductRecord {
  id: string;
  store_id: string;
  category_id: string;
  name: string;
  sku: string | null;
  unit: string;
  selling_price: number | null;
  stock: number;
  min_stock: number;
  is_active: boolean;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  categories?: { id: string; name: string } | null;
}

export interface StockMovementRecord {
  id: string;
  store_id: string;
  product_id: string;
  user_id: string;
  movement_number: string;
  movement_type: MovementType;
  quantity: number;
  unit: string;
  stock_before: number;
  stock_after: number;
  occurred_at: string;
  notes: string | null;
  created_at: string;
}

export interface SupplierRecord {
  id: string;
  store_id: string;
  name: string;
  phone: string;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PurchaseRecord {
  id: string;
  store_id: string;
  supplier_id: string;
  user_id: string;
  purchase_number: string;
  total_amount: number;
  purchased_at: string;
  notes: string | null;
  created_at: string;
  suppliers?: { id: string; name: string } | null;
}

export interface PurchaseItemRecord {
  id: string;
  purchase_id: string;
  store_id: string;
  product_id: string;
  quantity: number;
  unit: string;
  unit_cost: number;
  subtotal: number;
  created_at: string;
  products?: { id: string; name: string } | null;
}

export interface SaleRecord {
  id: string;
  store_id: string;
  user_id: string;
  sale_number: string;
  sale_type: "sale" | "return";
  parent_sale_id: string | null;
  total_amount: number;
  paid_amount: number;
  change_amount: number;
  payment_method: string;
  status: "completed" | "cancelled";
  sold_at: string;
  notes: string | null;
  created_at: string;
}

export interface SaleItemRecord {
  id: string;
  sale_id: string;
  store_id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  subtotal: number;
  created_at: string;
}
