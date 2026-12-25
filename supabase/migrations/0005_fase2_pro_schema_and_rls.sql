-- Migrasi 0005: Fase 2 (Paket Pro)
-- Tabel: suppliers, purchases, purchase_items, sales, sale_items, fase2_counters
-- Akses dibatasi ketat hanya untuk toko dengan lisensi plan = 'pro' dan status = 'active'.

-- 1. Helper RLS khusus Paket Pro
CREATE OR REPLACE FUNCTION public.is_pro_store_owner(p_store_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.stores s
    JOIN public.profiles p ON p.id = s.owner_id
    JOIN public.licenses l ON l.store_id = s.id
    WHERE s.id = p_store_id
      AND s.owner_id = auth.uid()
      AND p.is_active = true
      AND l.status = 'active'
      AND l.plan = 'pro'
  );
$$;

-- 2. Tabel penghitung nomor transaksi Fase 2 (PUR / POS / RET) per toko & hari (Asia/Jakarta)
CREATE TABLE IF NOT EXISTS public.fase2_counters (
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  doc_type text NOT NULL CHECK (doc_type IN ('purchase', 'sale', 'return')),
  doc_date date NOT NULL,
  last_seq integer NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
  PRIMARY KEY (store_id, doc_type, doc_date)
);

ALTER TABLE public.fase2_counters ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.next_fase2_doc_number(
  p_store_id uuid,
  p_doc_type text,
  p_occurred_at timestamptz
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_local_date date;
  v_seq integer;
  v_prefix text;
BEGIN
  v_local_date := (COALESCE(p_occurred_at, now()) AT TIME ZONE 'Asia/Jakarta')::date;

  v_prefix := CASE p_doc_type
    WHEN 'purchase' THEN 'PUR'
    WHEN 'sale' THEN 'POS'
    WHEN 'return' THEN 'RET'
    ELSE NULL
  END;

  IF v_prefix IS NULL THEN
    RAISE EXCEPTION 'Jenis dokumen Fase 2 tidak valid.';
  END IF;

  INSERT INTO public.fase2_counters (store_id, doc_type, doc_date, last_seq)
  VALUES (p_store_id, p_doc_type, v_local_date, 1)
  ON CONFLICT (store_id, doc_type, doc_date)
  DO UPDATE SET last_seq = public.fase2_counters.last_seq + 1
  RETURNING last_seq INTO v_seq;

  RETURN format(
    '%s-%s-%s',
    v_prefix,
    to_char(v_local_date, 'YYYYMMDD'),
    lpad(v_seq::text, 4, '0')
  );
END;
$$;

-- 3. Tabel suppliers
CREATE TABLE IF NOT EXISTS public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  phone text NOT NULL CHECK (char_length(trim(phone)) > 0),
  address text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_suppliers_store_active
  ON public.suppliers (store_id, is_active, name);

CREATE TRIGGER trg_suppliers_updated_at
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Tabel purchases & purchase_items
CREATE TABLE IF NOT EXISTS public.purchases (
  id uuid PRIMARY KEY,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  purchase_number text NOT NULL,
  total_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  purchased_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_purchases_store_number UNIQUE (store_id, purchase_number)
);

CREATE INDEX IF NOT EXISTS idx_purchases_store_date
  ON public.purchases (store_id, purchased_at DESC);

CREATE TABLE IF NOT EXISTS public.purchase_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id uuid NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity numeric(12,3) NOT NULL CHECK (quantity > 0),
  unit text NOT NULL CHECK (char_length(trim(unit)) > 0),
  unit_cost numeric(14,2) NOT NULL CHECK (unit_cost >= 0),
  subtotal numeric(14,2) NOT NULL CHECK (subtotal >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase
  ON public.purchase_items (purchase_id);

-- 5. Tabel sales & sale_items (siap untuk POS, Struk, dan Retur di Tahap 2B-2C)
CREATE TABLE IF NOT EXISTS public.sales (
  id uuid PRIMARY KEY,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  sale_number text NOT NULL,
  sale_type text NOT NULL DEFAULT 'sale' CHECK (sale_type IN ('sale', 'return')),
  parent_sale_id uuid REFERENCES public.sales(id) ON DELETE RESTRICT,
  total_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  paid_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  change_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (change_amount >= 0),
  payment_method text NOT NULL DEFAULT 'cash',
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'cancelled')),
  sold_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_sales_store_number UNIQUE (store_id, sale_number)
);

CREATE INDEX IF NOT EXISTS idx_sales_store_sold
  ON public.sales (store_id, sold_at DESC);

CREATE TABLE IF NOT EXISTS public.sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name text NOT NULL,
  quantity numeric(12,3) NOT NULL CHECK (quantity > 0),
  unit text NOT NULL CHECK (char_length(trim(unit)) > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  subtotal numeric(14,2) NOT NULL CHECK (subtotal >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sale_items_sale
  ON public.sale_items (sale_id);

-- 6. RLS & GRANT khusus Pro
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "suppliers_pro_all"
  ON public.suppliers FOR ALL
  USING (public.is_pro_store_owner(store_id))
  WITH CHECK (public.is_pro_store_owner(store_id));

CREATE POLICY "purchases_pro_select"
  ON public.purchases FOR SELECT
  USING (public.is_pro_store_owner(store_id));

CREATE POLICY "purchase_items_pro_select"
  ON public.purchase_items FOR SELECT
  USING (public.is_pro_store_owner(store_id));

CREATE POLICY "sales_pro_select"
  ON public.sales FOR SELECT
  USING (public.is_pro_store_owner(store_id));

CREATE POLICY "sale_items_pro_select"
  ON public.sale_items FOR SELECT
  USING (public.is_pro_store_owner(store_id));

GRANT SELECT, INSERT, UPDATE ON TABLE public.suppliers TO authenticated;
GRANT SELECT ON TABLE public.purchases TO authenticated;
GRANT SELECT ON TABLE public.purchase_items TO authenticated;
GRANT SELECT ON TABLE public.sales TO authenticated;
GRANT SELECT ON TABLE public.sale_items TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_pro_store_owner(uuid) TO authenticated;

-- 7. RPC Pembelian Atomik & Idempoten (otomatis menambah stok via record_stock_movement)
CREATE OR REPLACE FUNCTION public.record_purchase(
  p_purchase_id uuid,
  p_supplier_id uuid,
  p_purchased_at timestamptz,
  p_notes text,
  p_items jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_store_id uuid;
  v_existing public.purchases%ROWTYPE;
  v_supplier public.suppliers%ROWTYPE;
  v_purchase_number text;
  v_purchased_at timestamptz := COALESCE(p_purchased_at, now());
  v_clean_notes text := NULLIF(trim(COALESCE(p_notes, '')), '');
  v_item jsonb;
  v_product public.products%ROWTYPE;
  v_qty numeric(12,3);
  v_cost numeric(14,2);
  v_subtotal numeric(14,2);
  v_total numeric(14,2) := 0;
  v_idx integer := 0;
  v_movement_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sesi tidak valid. Silakan login kembali.';
  END IF;

  IF p_purchase_id IS NULL THEN
    RAISE EXCEPTION 'ID pembelian wajib diisi.';
  END IF;

  SELECT s.id INTO v_store_id
  FROM public.stores s
  WHERE s.owner_id = v_user_id;

  IF v_store_id IS NULL OR NOT public.is_pro_store_owner(v_store_id) THEN
    RAISE EXCEPTION 'Fitur pembelian hanya tersedia untuk paket Pro yang aktif.';
  END IF;

  SELECT * INTO v_existing
  FROM public.purchases
  WHERE id = p_purchase_id;

  IF FOUND THEN
    IF v_existing.store_id <> v_store_id THEN
      RAISE EXCEPTION 'ID pembelian sudah digunakan toko lain.';
    END IF;
    RETURN jsonb_build_object(
      'id', v_existing.id,
      'purchase_number', v_existing.purchase_number,
      'total_amount', v_existing.total_amount,
      'duplicate', true
    );
  END IF;

  SELECT * INTO v_supplier
  FROM public.suppliers
  WHERE id = p_supplier_id AND store_id = v_store_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supplier tidak ditemukan di toko Anda.';
  END IF;

  IF NOT v_supplier.is_active THEN
    RAISE EXCEPTION 'Supplier sedang nonaktif.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Minimal harus ada 1 item barang dalam pembelian.';
  END IF;

  v_purchase_number := public.next_fase2_doc_number(v_store_id, 'purchase', v_purchased_at);

  INSERT INTO public.purchases (
    id, store_id, supplier_id, user_id, purchase_number, total_amount, purchased_at, notes
  )
  VALUES (
    p_purchase_id, v_store_id, v_supplier.id, v_user_id, v_purchase_number, 0, v_purchased_at, v_clean_notes
  );

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_idx := v_idx + 1;
    v_qty := round((v_item ->> 'quantity')::numeric, 3);
    v_cost := round((v_item ->> 'unitCost')::numeric, 2);

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah barang pembelian harus lebih besar dari 0.';
    END IF;

    IF v_cost IS NULL OR v_cost < 0 THEN
      RAISE EXCEPTION 'Harga beli satuan tidak boleh negatif.';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item ->> 'productId')::uuid AND store_id = v_store_id;

    IF NOT FOUND OR v_product.is_archived THEN
      RAISE EXCEPTION 'Produk pembelian tidak valid atau sudah diarsipkan.';
    END IF;

    v_subtotal := round(v_qty * v_cost, 2);
    v_total := round(v_total + v_subtotal, 2);

    INSERT INTO public.purchase_items (
      purchase_id, store_id, product_id, quantity, unit, unit_cost, subtotal
    )
    VALUES (
      p_purchase_id, v_store_id, v_product.id, v_qty, v_product.unit, v_cost, v_subtotal
    );

    -- Deterministic UUID per item pembelian agar idempoten
    v_movement_id := md5(p_purchase_id::text || ':' || v_idx::text)::uuid;

    PERFORM public.record_stock_movement(
      v_movement_id,
      v_product.id,
      'in',
      v_qty,
      v_purchased_at,
      'Pembelian ' || v_purchase_number || ' (' || v_supplier.name || ')'
    );
  END LOOP;

  UPDATE public.purchases
  SET total_amount = v_total
  WHERE id = p_purchase_id;

  RETURN jsonb_build_object(
    'id', p_purchase_id,
    'purchase_number', v_purchase_number,
    'total_amount', v_total,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_purchase(uuid, uuid, timestamptz, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_purchase(uuid, uuid, timestamptz, text, jsonb) TO authenticated;
