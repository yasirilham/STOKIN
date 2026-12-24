-- Migrasi 0003: Backfill profil untuk akun yang terdaftar sebelum migrasi 0001
-- dan tambahkan policy insert profil milik sendiri.

INSERT INTO public.profiles (id, email, full_name, is_active)
SELECT
  u.id,
  COALESCE(u.email, ''),
  NULLIF(trim(COALESCE(u.raw_user_meta_data ->> 'full_name', '')), ''),
  true
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND policyname = 'profiles_insert_own'
  ) THEN
    CREATE POLICY "profiles_insert_own"
      ON public.profiles FOR INSERT
      WITH CHECK (auth.uid() = id AND is_active = true);
  END IF;
END $$;
