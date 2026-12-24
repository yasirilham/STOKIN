-- Migrasi Tahap 3: Proteksi kolom stok, penghitung nomor transaksi atomik,
-- dan RPC mutasi stok atomik & idempoten.

-- 1. Tabel penghitung nomor transaksi per toko, jenis, dan hari (Asia/Jakarta)
CREATE TABLE IF NOT EXISTS public.stock_movement_counters (
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  movement_type text NOT NULL CHECK (movement_type IN ('in', 'out', 'adjustment')),
  movement_date date NOT NULL,
  last_seq integer NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
  PRIMARY KEY (store_id, movement_type, movement_date)
);

ALTER TABLE public.stock_movement_counters ENABLE ROW LEVEL SECURITY;
-- Tidak ada policy SELECT/INSERT/UPDATE untuk client; hanya diakses lewat RPC SECURITY DEFINER.

-- 2. Trigger proteksi: products.stock hanya boleh berubah melalui fungsi mutasi stok
CREATE OR REPLACE FUNCTION public.prevent_direct_stock_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.stock IS DISTINCT FROM OLD.stock
     AND current_setting('stokin.allow_stock_mutation', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'Stok produk hanya dapat diubah melalui fungsi mutasi stok.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_protect_stock ON public.products;
CREATE TRIGGER trg_products_protect_stock
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_direct_stock_update();

-- 3. Fungsi pembangkit nomor transaksi atomik (Asia/Jakarta)
CREATE OR REPLACE FUNCTION public.next_stock_movement_number(
  p_store_id uuid,
  p_movement_type text,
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

  v_prefix := CASE p_movement_type
    WHEN 'in' THEN 'STK-IN'
    WHEN 'out' THEN 'STK-OUT'
    WHEN 'adjustment' THEN 'STK-ADJ'
    ELSE NULL
  END;

  IF v_prefix IS NULL THEN
    RAISE EXCEPTION 'Jenis mutasi stok tidak valid.';
  END IF;

  INSERT INTO public.stock_movement_counters (store_id, movement_type, movement_date, last_seq)
  VALUES (p_store_id, p_movement_type, v_local_date, 1)
  ON CONFLICT (store_id, movement_type, movement_date)
  DO UPDATE SET last_seq = public.stock_movement_counters.last_seq + 1
  RETURNING last_seq INTO v_seq;

  RETURN format(
    '%s-%s-%s',
    v_prefix,
    to_char(v_local_date, 'YYYYMMDD'),
    lpad(v_seq::text, 4, '0')
  );
END;
$$;

-- 4. RPC Mutasi Stok Atomik & Idempoten (dipakai stok awal, Tahap 4, dan sinkronisasi Tahap 5)
CREATE OR REPLACE FUNCTION public.record_stock_movement(
  p_movement_id uuid,
  p_product_id uuid,
  p_movement_type text,
  p_quantity numeric,
  p_occurred_at timestamptz DEFAULT now(),
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_store_id uuid;
  v_is_active boolean;
  v_has_license boolean;
  v_existing public.stock_movements%ROWTYPE;
  v_product public.products%ROWTYPE;
  v_qty numeric(12,3);
  v_stock_before numeric(12,3);
  v_stock_after numeric(12,3);
  v_movement_number text;
  v_clean_notes text := NULLIF(trim(COALESCE(p_notes, '')), '');
  v_occurred timestamptz := COALESCE(p_occurred_at, now());
  v_created public.stock_movements%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sesi tidak valid. Silakan login kembali.';
  END IF;

  IF p_movement_id IS NULL THEN
    RAISE EXCEPTION 'ID transaksi (idempotency key) wajib diisi.';
  END IF;

  SELECT is_active INTO v_is_active
  FROM public.profiles
  WHERE id = v_user_id;

  IF COALESCE(v_is_active, false) = false THEN
    RAISE EXCEPTION 'Akun Anda tidak aktif.';
  END IF;

  SELECT id INTO v_store_id
  FROM public.stores
  WHERE owner_id = v_user_id;

  IF v_store_id IS NULL THEN
    RAISE EXCEPTION 'Toko tidak ditemukan untuk akun ini.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.licenses
    WHERE store_id = v_store_id AND status = 'active'
  ) INTO v_has_license;

  IF NOT v_has_license THEN
    RAISE EXCEPTION 'Lisensi toko belum aktif.';
  END IF;

  -- Idempotensi: jika UUID sudah pernah diproses untuk toko ini, kembalikan data yang ada
  SELECT * INTO v_existing
  FROM public.stock_movements
  WHERE id = p_movement_id;

  IF FOUND THEN
    IF v_existing.store_id <> v_store_id THEN
      RAISE EXCEPTION 'ID transaksi sudah digunakan oleh toko lain.';
    END IF;
    RETURN jsonb_build_object(
      'id', v_existing.id,
      'movement_number', v_existing.movement_number,
      'stock_before', v_existing.stock_before,
      'stock_after', v_existing.stock_after,
      'duplicate', true
    );
  END IF;

  IF p_movement_type NOT IN ('in', 'out', 'adjustment') THEN
    RAISE EXCEPTION 'Jenis mutasi stok tidak valid.';
  END IF;

  v_qty := round(p_quantity::numeric, 3);

  IF p_movement_type IN ('in', 'out') AND (v_qty IS NULL OR v_qty <= 0) THEN
    RAISE EXCEPTION 'Jumlah mutasi harus lebih besar dari 0.';
  END IF;

  IF p_movement_type = 'adjustment' THEN
    IF v_qty IS NULL OR v_qty = 0 THEN
      RAISE EXCEPTION 'Jumlah penyesuaian tidak boleh 0.';
    END IF;
    IF v_clean_notes IS NULL THEN
      RAISE EXCEPTION 'Alasan penyesuaian stok wajib diisi.';
    END IF;
  END IF;

  -- Kunci baris produk untuk mencegah race condition stok negatif
  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id AND store_id = v_store_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produk tidak ditemukan di toko Anda.';
  END IF;

  IF v_product.is_archived THEN
    RAISE EXCEPTION 'Produk yang diarsipkan tidak dapat dimutasi stoknya.';
  END IF;

  v_stock_before := v_product.stock;

  IF p_movement_type = 'in' THEN
    v_stock_after := v_stock_before + v_qty;
  ELSIF p_movement_type = 'out' THEN
    v_stock_after := v_stock_before - v_qty;
  ELSE
    v_stock_after := v_stock_before + v_qty;
  END IF;

  IF v_stock_after < 0 THEN
    RAISE EXCEPTION 'Stok tidak mencukupi. Tersedia: %, diminta keluar: %.', v_stock_before, abs(v_qty);
  END IF;

  v_movement_number := public.next_stock_movement_number(v_store_id, p_movement_type, v_occurred);

  PERFORM set_config('stokin.allow_stock_mutation', 'true', true);

  UPDATE public.products
  SET stock = v_stock_after
  WHERE id = v_product.id;

  INSERT INTO public.stock_movements (
    id,
    store_id,
    product_id,
    user_id,
    movement_number,
    movement_type,
    quantity,
    unit,
    stock_before,
    stock_after,
    occurred_at,
    notes
  )
  VALUES (
    p_movement_id,
    v_store_id,
    v_product.id,
    v_user_id,
    v_movement_number,
    p_movement_type,
    v_qty,
    v_product.unit,
    v_stock_before,
    v_stock_after,
    v_occurred,
    v_clean_notes
  )
  RETURNING * INTO v_created;

  RETURN jsonb_build_object(
    'id', v_created.id,
    'movement_number', v_created.movement_number,
    'stock_before', v_created.stock_before,
    'stock_after', v_created.stock_after,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_stock_movement(uuid, uuid, text, numeric, timestamptz, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_stock_movement(uuid, uuid, text, numeric, timestamptz, text) TO authenticated;

-- 5. RPC Buat Produk + Stok Awal dalam Satu Transaksi (F-PRD-05)
CREATE OR REPLACE FUNCTION public.create_product_with_initial_stock(
  p_category_id uuid,
  p_name text,
  p_sku text,
  p_unit text,
  p_selling_price numeric,
  p_initial_stock numeric,
  p_min_stock numeric,
  p_is_active boolean,
  p_initial_movement_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_store_id uuid;
  v_is_active boolean;
  v_has_license boolean;
  v_product public.products%ROWTYPE;
  v_init_qty numeric(12,3) := round(COALESCE(p_initial_stock, 0)::numeric, 3);
  v_min_qty numeric(12,3) := round(COALESCE(p_min_stock, 0)::numeric, 3);
  v_price numeric(14,2) := CASE WHEN p_selling_price IS NULL THEN NULL ELSE round(p_selling_price::numeric, 2) END;
  v_clean_name text := trim(COALESCE(p_name, ''));
  v_clean_unit text := trim(COALESCE(p_unit, ''));
  v_clean_sku text := NULLIF(trim(COALESCE(p_sku, '')), '');
  v_movement_result jsonb := NULL;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sesi tidak valid. Silakan login kembali.';
  END IF;

  SELECT is_active INTO v_is_active
  FROM public.profiles
  WHERE id = v_user_id;

  IF COALESCE(v_is_active, false) = false THEN
    RAISE EXCEPTION 'Akun Anda tidak aktif.';
  END IF;

  SELECT id INTO v_store_id
  FROM public.stores
  WHERE owner_id = v_user_id;

  IF v_store_id IS NULL THEN
    RAISE EXCEPTION 'Toko tidak ditemukan.';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.licenses
    WHERE store_id = v_store_id AND status = 'active'
  ) INTO v_has_license;

  IF NOT v_has_license THEN
    RAISE EXCEPTION 'Lisensi toko belum aktif.';
  END IF;

  IF char_length(v_clean_name) = 0 THEN
    RAISE EXCEPTION 'Nama produk wajib diisi.';
  END IF;

  IF char_length(v_clean_unit) = 0 THEN
    RAISE EXCEPTION 'Satuan produk wajib diisi.';
  END IF;

  IF v_init_qty < 0 OR v_min_qty < 0 THEN
    RAISE EXCEPTION 'Stok awal dan stok minimum tidak boleh negatif.';
  END IF;

  IF v_price IS NOT NULL AND v_price < 0 THEN
    RAISE EXCEPTION 'Harga jual tidak boleh negatif.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.categories
    WHERE id = p_category_id AND store_id = v_store_id
  ) THEN
    RAISE EXCEPTION 'Kategori tidak ditemukan di toko Anda.';
  END IF;

  INSERT INTO public.products (
    store_id,
    category_id,
    name,
    sku,
    unit,
    selling_price,
    stock,
    min_stock,
    is_active,
    is_archived
  )
  VALUES (
    v_store_id,
    p_category_id,
    v_clean_name,
    v_clean_sku,
    v_clean_unit,
    v_price,
    0,
    v_min_qty,
    COALESCE(p_is_active, true),
    false
  )
  RETURNING * INTO v_product;

  IF v_init_qty > 0 THEN
    v_movement_result := public.record_stock_movement(
      COALESCE(p_initial_movement_id, gen_random_uuid()),
      v_product.id,
      'in',
      v_init_qty,
      now(),
      'Stok awal produk'
    );
  END IF;

  RETURN jsonb_build_object(
    'product_id', v_product.id,
    'movement', v_movement_result
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_product_with_initial_stock(uuid, text, text, text, numeric, numeric, numeric, boolean, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_product_with_initial_stock(uuid, text, text, text, numeric, numeric, numeric, boolean, uuid) TO authenticated;
