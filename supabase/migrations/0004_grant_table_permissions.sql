-- Migrasi 0004: Memberikan hak akses tabel (GRANT) kepada role authenticated.
-- RLS tetap membatasi akses baris per pemilik toko.

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.stores TO authenticated;
GRANT SELECT ON TABLE public.licenses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;
GRANT SELECT ON TABLE public.stock_movements TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_store_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_license(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_stock_movement(uuid, uuid, text, numeric, timestamptz, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_product_with_initial_stock(uuid, text, text, text, numeric, numeric, numeric, boolean, uuid) TO authenticated;
