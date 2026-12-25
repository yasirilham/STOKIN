-- Migrasi 0006: RPC Penjualan POS (record_sale) & Pembatalan/Retur (record_sale_return)
-- Khusus Paket Pro, atomik, idempoten, dan menjaga stok tidak pernah negatif.

CREATE OR REPLACE FUNCTION public.record_sale(
  p_sale_id uuid,
  p_sold_at timestamptz,
  p_paid_amount numeric,
  p_payment_method text,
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
  v_existing public.sales%ROWTYPE;
  v_sale_number text;
  v_sold_at timestamptz := COALESCE(p_sold_at, now());
  v_paid numeric(14,2) := round(COALESCE(p_paid_amount, 0)::numeric, 2);
  v_method text := COALESCE(NULLIF(trim(COALESCE(p_payment_method, '')), ''), 'cash');
  v_clean_notes text := NULLIF(trim(COALESCE(p_notes, '')), '');
  v_item jsonb;
  v_product public.products%ROWTYPE;
  v_qty numeric(12,3);
  v_price numeric(14,2);
  v_subtotal numeric(14,2);
  v_total numeric(14,2) := 0;
  v_change numeric(14,2) := 0;
  v_idx integer := 0;
  v_movement_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sesi tidak valid. Silakan login kembali.';
  END IF;

  IF p_sale_id IS NULL THEN
    RAISE EXCEPTION 'ID transaksi penjualan wajib diisi.';
  END IF;

  SELECT s.id INTO v_store_id
  FROM public.stores s
  WHERE s.owner_id = v_user_id;

  IF v_store_id IS NULL OR NOT public.is_pro_store_owner(v_store_id) THEN
    RAISE EXCEPTION 'Fitur POS hanya tersedia untuk paket Pro yang aktif.';
  END IF;

  -- Idempotensi: jika UUID sudah pernah diproses untuk toko ini
  SELECT * INTO v_existing
  FROM public.sales
  WHERE id = p_sale_id;

  IF FOUND THEN
    IF v_existing.store_id <> v_store_id THEN
      RAISE EXCEPTION 'ID transaksi sudah digunakan toko lain.';
    END IF;
    RETURN jsonb_build_object(
      'id', v_existing.id,
      'sale_number', v_existing.sale_number,
      'total_amount', v_existing.total_amount,
      'paid_amount', v_existing.paid_amount,
      'change_amount', v_existing.change_amount,
      'sold_at', v_existing.sold_at,
      'duplicate', true
    );
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Minimal harus ada 1 barang dalam transaksi POS.';
  END IF;

  v_sale_number := public.next_fase2_doc_number(v_store_id, 'sale', v_sold_at);

  INSERT INTO public.sales (
    id, store_id, user_id, sale_number, sale_type, total_amount, paid_amount, change_amount, payment_method, status, sold_at, notes
  )
  VALUES (
    p_sale_id, v_store_id, v_user_id, v_sale_number, 'sale', 0, v_paid, 0, v_method, 'completed', v_sold_at, v_clean_notes
  );

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_idx := v_idx + 1;
    v_qty := round((v_item ->> 'quantity')::numeric, 3);
    v_price := round((v_item ->> 'unitPrice')::numeric, 2);

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah barang harus lebih besar dari 0.';
    END IF;

    IF v_price IS NULL OR v_price < 0 THEN
      RAISE EXCEPTION 'Harga jual tidak boleh negatif.';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item ->> 'productId')::uuid AND store_id = v_store_id;

    IF NOT FOUND OR v_product.is_archived THEN
      RAISE EXCEPTION 'Produk tidak valid atau sudah diarsipkan.';
    END IF;

    v_subtotal := round(v_qty * v_price, 2);
    v_total := round(v_total + v_subtotal, 2);

    INSERT INTO public.sale_items (
      sale_id, store_id, product_id, product_name, quantity, unit, unit_price, subtotal
    )
    VALUES (
      p_sale_id, v_store_id, v_product.id, v_product.name, v_qty, v_product.unit, v_price, v_subtotal
    );

    -- Kurangi stok secara atomik via record_stock_movement (otomatis tolak jika stok tidak cukup)
    v_movement_id := md5(p_sale_id::text || ':sale:' || v_idx::text)::uuid;

    PERFORM public.record_stock_movement(
      v_movement_id,
      v_product.id,
      'out',
      v_qty,
      v_sold_at,
      'Penjualan ' || v_sale_number
    );
  END LOOP;

  IF v_paid < v_total THEN
    RAISE EXCEPTION 'Pembayaran kurang dari total belanja.';
  END IF;

  v_change := round(v_paid - v_total, 2);

  UPDATE public.sales
  SET total_amount = v_total,
      change_amount = v_change
  WHERE id = p_sale_id;

  RETURN jsonb_build_object(
    'id', p_sale_id,
    'sale_number', v_sale_number,
    'total_amount', v_total,
    'paid_amount', v_paid,
    'change_amount', v_change,
    'sold_at', v_sold_at,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_sale(uuid, timestamptz, numeric, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_sale(uuid, timestamptz, numeric, text, text, jsonb) TO authenticated;

-- RPC Pembatalan / Retur Penjualan Atomik (mengembalikan stok & menjaga riwayat)
CREATE OR REPLACE FUNCTION public.record_sale_return(
  p_return_id uuid,
  p_parent_sale_id uuid,
  p_returned_at timestamptz,
  p_notes text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_store_id uuid;
  v_existing public.sales%ROWTYPE;
  v_orig public.sales%ROWTYPE;
  v_return_number text;
  v_returned_at timestamptz := COALESCE(p_returned_at, now());
  v_clean_notes text := NULLIF(trim(COALESCE(p_notes, '')), '');
  v_item public.sale_items%ROWTYPE;
  v_idx integer := 0;
  v_movement_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Sesi tidak valid. Silakan login kembali.';
  END IF;

  IF p_return_id IS NULL OR p_parent_sale_id IS NULL THEN
    RAISE EXCEPTION 'ID retur dan ID transaksi asal wajib diisi.';
  END IF;

  SELECT s.id INTO v_store_id
  FROM public.stores s
  WHERE s.owner_id = v_user_id;

  IF v_store_id IS NULL OR NOT public.is_pro_store_owner(v_store_id) THEN
    RAISE EXCEPTION 'Fitur retur penjualan hanya tersedia untuk paket Pro yang aktif.';
  END IF;

  IF v_clean_notes IS NULL THEN
    RAISE EXCEPTION 'Alasan pembatalan/retur wajib diisi.';
  END IF;

  SELECT * INTO v_existing
  FROM public.sales
  WHERE id = p_return_id;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'id', v_existing.id,
      'sale_number', v_existing.sale_number,
      'total_amount', v_existing.total_amount,
      'duplicate', true
    );
  END IF;

  SELECT * INTO v_orig
  FROM public.sales
  WHERE id = p_parent_sale_id AND store_id = v_store_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi penjualan tidak ditemukan.';
  END IF;

  IF v_orig.sale_type <> 'sale' THEN
    RAISE EXCEPTION 'Hanya transaksi penjualan yang dapat diretur.';
  END IF;

  IF v_orig.status = 'cancelled' THEN
    RAISE EXCEPTION 'Transaksi penjualan ini sudah pernah dibatalkan/diretur.';
  END IF;

  v_return_number := public.next_fase2_doc_number(v_store_id, 'return', v_returned_at);

  INSERT INTO public.sales (
    id, store_id, user_id, sale_number, sale_type, parent_sale_id,
    total_amount, paid_amount, change_amount, payment_method, status, sold_at, notes
  )
  VALUES (
    p_return_id, v_store_id, v_user_id, v_return_number, 'return', v_orig.id,
    v_orig.total_amount, v_orig.total_amount, 0, v_orig.payment_method, 'completed', v_returned_at, v_clean_notes
  );

  FOR v_item IN
    SELECT * FROM public.sale_items WHERE sale_id = v_orig.id
  LOOP
    v_idx := v_idx + 1;

    INSERT INTO public.sale_items (
      sale_id, store_id, product_id, product_name, quantity, unit, unit_price, subtotal
    )
    VALUES (
      p_return_id, v_store_id, v_item.product_id, v_item.product_name, v_item.quantity, v_item.unit, v_item.unit_price, v_item.subtotal
    );

    v_movement_id := md5(p_return_id::text || ':return:' || v_idx::text)::uuid;

    PERFORM public.record_stock_movement(
      v_movement_id,
      v_item.product_id,
      'in',
      v_item.quantity,
      v_returned_at,
      'Retur ' || v_return_number || ' (' || v_orig.sale_number || '): ' || v_clean_notes
    );
  END LOOP;

  UPDATE public.sales
  SET status = 'cancelled'
  WHERE id = v_orig.id;

  RETURN jsonb_build_object(
    'id', p_return_id,
    'sale_number', v_return_number,
    'total_amount', v_orig.total_amount,
    'duplicate', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_sale_return(uuid, uuid, timestamptz, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_sale_return(uuid, uuid, timestamptz, text) TO authenticated;
