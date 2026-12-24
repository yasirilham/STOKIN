-- Migrasi Tahap 2: Schema MVP & RLS untuk Stokin
-- Tabel: profiles, stores, licenses, categories, products, stock_movements

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Trigger helper untuk updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Tabel profiles (1:1 dengan auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Cegah pengguna mengubah status is_active sendiri dari client
CREATE OR REPLACE FUNCTION public.prevent_profile_is_active_self_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('role', true) = 'authenticated'
     AND NEW.is_active IS DISTINCT FROM OLD.is_active THEN
    RAISE EXCEPTION 'Status aktif akun hanya dapat diubah oleh administrator';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_protect_is_active
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_is_active_self_change();

-- Sinkron otomatis saat user mendaftar di auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), '')
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 3. Tabel stores (1 akun pemilik = 1 toko)
CREATE TABLE IF NOT EXISTS public.stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  address text,
  phone text,
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_stores_updated_at
  BEFORE UPDATE ON public.stores
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Tabel licenses (1 lisensi = 1 toko, kode sekali pakai)
CREATE TABLE IF NOT EXISTS public.licenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (char_length(trim(code)) > 0),
  plan text NOT NULL CHECK (plan IN ('basic', 'pro')),
  status text NOT NULL DEFAULT 'unused' CHECK (status IN ('unused', 'active', 'revoked')),
  store_id uuid UNIQUE REFERENCES public.stores(id) ON DELETE SET NULL,
  activated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  activated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_licenses_store_id ON public.licenses (store_id);

-- 5. Tabel categories
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_categories_store_id ON public.categories (store_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_store_name_unique
  ON public.categories (store_id, lower(trim(name)));

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 6. Tabel products
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  sku text,
  unit text NOT NULL CHECK (char_length(trim(unit)) > 0),
  selling_price numeric(14,2) CHECK (selling_price IS NULL OR selling_price >= 0),
  stock numeric(12,3) NOT NULL DEFAULT 0 CHECK (stock >= 0),
  min_stock numeric(12,3) NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  is_active boolean NOT NULL DEFAULT true,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_store_id ON public.products (store_id);
CREATE INDEX IF NOT EXISTS idx_products_store_category ON public.products (store_id, category_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_store_sku_unique
  ON public.products (store_id, lower(trim(sku)))
  WHERE sku IS NOT NULL AND trim(sku) <> '';

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 7. Tabel stock_movements (immutable, idempoten via UUID PK)
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id uuid PRIMARY KEY,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  movement_number text NOT NULL,
  movement_type text NOT NULL CHECK (movement_type IN ('in', 'out', 'adjustment')),
  quantity numeric(12,3) NOT NULL CHECK (quantity <> 0),
  unit text NOT NULL CHECK (char_length(trim(unit)) > 0),
  stock_before numeric(12,3) NOT NULL CHECK (stock_before >= 0),
  stock_after numeric(12,3) NOT NULL CHECK (stock_after >= 0),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_stock_movements_store_number UNIQUE (store_id, movement_number)
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_store_occurred
  ON public.stock_movements (store_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product
  ON public.stock_movements (store_id, product_id, occurred_at DESC);

-- 8. Helper RLS kepemilikan toko
CREATE OR REPLACE FUNCTION public.is_store_owner(p_store_id uuid)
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
    WHERE s.id = p_store_id
      AND s.owner_id = auth.uid()
      AND p.is_active = true
  );
$$;

-- 9. Aktivasi Row Level Security (RLS) pada semua tabel MVP
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

-- Policies: profiles
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Policies: stores
CREATE POLICY "stores_select_own"
  ON public.stores FOR SELECT
  USING (owner_id = auth.uid());

CREATE POLICY "stores_insert_own"
  ON public.stores FOR INSERT
  WITH CHECK (
    owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.is_active = true
    )
  );

CREATE POLICY "stores_update_own"
  ON public.stores FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Policies: licenses (hanya baca milik toko sendiri; aktivasi wajib lewat RPC)
CREATE POLICY "licenses_select_own_store"
  ON public.licenses FOR SELECT
  USING (public.is_store_owner(store_id));

-- Policies: categories
CREATE POLICY "categories_all_own_store"
  ON public.categories FOR ALL
  USING (public.is_store_owner(store_id))
  WITH CHECK (public.is_store_owner(store_id));

-- Policies: products
CREATE POLICY "products_all_own_store"
  ON public.products FOR ALL
  USING (public.is_store_owner(store_id))
  WITH CHECK (public.is_store_owner(store_id));

-- Policies: stock_movements (hanya baca; insert/update/delete langsung diblokir)
CREATE POLICY "stock_movements_select_own_store"
  ON public.stock_movements FOR SELECT
  USING (public.is_store_owner(store_id));

-- 10. RPC Aktivasi Lisensi Atomik
CREATE OR REPLACE FUNCTION public.activate_license(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_is_active boolean;
  v_store_id uuid;
  v_clean_code text := upper(trim(COALESCE(p_code, '')));
  v_license public.licenses%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sesi tidak valid. Silakan login kembali.';
  END IF;

  SELECT is_active INTO v_is_active
  FROM public.profiles
  WHERE id = v_user_id;

  IF COALESCE(v_is_active, false) = false THEN
    RAISE EXCEPTION 'Akun Anda tidak aktif. Hubungi admin Stokin.';
  END IF;

  IF char_length(v_clean_code) = 0 THEN
    RAISE EXCEPTION 'Kode lisensi wajib diisi.';
  END IF;

  SELECT id INTO v_store_id
  FROM public.stores
  WHERE owner_id = v_user_id;

  IF v_store_id IS NULL THEN
    RAISE EXCEPTION 'Lengkapi profil toko terlebih dahulu sebelum mengaktifkan lisensi.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.licenses
    WHERE store_id = v_store_id AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'Toko Anda sudah memiliki lisensi aktif.';
  END IF;

  SELECT * INTO v_license
  FROM public.licenses
  WHERE upper(trim(code)) = v_clean_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kode lisensi tidak ditemukan atau tidak valid.';
  END IF;

  IF v_license.status <> 'unused' OR v_license.store_id IS NOT NULL THEN
    RAISE EXCEPTION 'Kode lisensi sudah digunakan atau tidak berlaku.';
  END IF;

  UPDATE public.licenses
  SET
    status = 'active',
    store_id = v_store_id,
    activated_by = v_user_id,
    activated_at = now()
  WHERE id = v_license.id
  RETURNING * INTO v_license;

  RETURN jsonb_build_object(
    'id', v_license.id,
    'plan', v_license.plan,
    'status', v_license.status,
    'store_id', v_license.store_id,
    'activated_at', v_license.activated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.activate_license(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.activate_license(text) TO authenticated;
