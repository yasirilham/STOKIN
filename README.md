# Stokin — Sistem Pencatatan Stok UMKM (MVP)

Sistem pencatatan stok barang berbasis Progressive Web App (PWA) untuk UMKM toko kelontong dan sembako, dibangun dengan **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL & Auth)**, **IndexedDB**, dan **Service Worker**.

---

## 1. Prasyarat

- Node.js `>= 20` dan `npm`
- Akun & Project **Supabase** (PostgreSQL + Auth)
- Browser target: Google Chrome atau Microsoft Edge (Windows & Android)

---

## 2. Konfigurasi Environment Variables

Salin `.env.example` menjadi `.env.local` di root proyek:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-atau-publishable-key>
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_APP_NAME=Stokin
NEXT_PUBLIC_APP_ENV=development
```

> **Keamanan:** Jangan pernah menaruh `SUPABASE_SERVICE_ROLE_KEY` pada variabel berawalan `NEXT_PUBLIC_` dan jangan commit `.env.local` ke Git.

---

## 3. Migrasi Database Supabase

Jalankan file migrasi berikut secara berurutan di **Supabase Dashboard → SQL Editor**:

1. `supabase/migrations/0001_mvp_schema_and_rls.sql` — Membuat tabel MVP (`profiles`, `stores`, `licenses`, `categories`, `products`, `stock_movements`), RLS per toko, trigger profil, dan RPC `activate_license`.
2. `supabase/migrations/0002_stock_mutation_rpc_and_guards.sql` — Membuat `stock_movement_counters`, proteksi `products.stock`, RPC `record_stock_movement` (atomik & idempoten), dan RPC `create_product_with_initial_stock`.
3. `supabase/migrations/0003_ensure_profile_on_store_save.sql` — Backfill profil dari `auth.users` dan policy insert profil milik sendiri.
4. `supabase/migrations/0004_grant_table_permissions.sql` — Memberikan hak akses `GRANT` yang dibutuhkan role `authenticated` (tetap dibatasi oleh RLS).

### Membuat Kode Lisensi Awal

Karena halaman admin belum masuk cakupan MVP, buat kode lisensi sekali pakai langsung di SQL Editor:

```sql
INSERT INTO public.licenses (code, plan, status)
VALUES
  ('STOKIN-BASIC-0001', 'basic', 'unused'),
  ('STOKIN-PRO-0001', 'pro', 'unused');
```

### Konfigurasi Auth Redirect URL

Di **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL**: `http://localhost:3000` (atau domain HTTPS produksi)
- **Redirect URLs**: tambahkan `http://localhost:3000/auth/callback` dan `https://<domain-anda>/auth/callback`

---

## 4. Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000/status` untuk memastikan koneksi ke Supabase berstatus **Terhubung**.

### Perintah Verifikasi Kualitas

```bash
npm run typecheck   # Pemeriksaan TypeScript (tsc --noEmit)
npm run lint        # Pemeriksaan ESLint
npm test            # Menjalankan unit test (Vitest)
npm run build       # Build produksi Next.js
```

---

## 5. Deployment (HTTPS)

Aplikasi Next.js ini dapat di-deploy ke **Vercel** atau **VPS** (Node.js + reverse proxy Nginx/Caddy dengan HTTPS).

1. Pastikan seluruh environment variables pada bagian 2 terpasang di platform hosting.
2. Jalankan `npm run build` dan `npm run start` (port default `3000`).
3. Pastikan domain menggunakan **HTTPS** agar **Service Worker**, **Web App Manifest**, dan instalasi PWA berjalan di Chrome dan Edge.
4. Perbarui **Site URL** dan **Redirect URLs** di Supabase Auth sesuai domain produksi.

---

## 6. Monitoring

- **Health Check API**: `GET /api/health` mengembalikan status aplikasi (`ok`) dan status konektivitas Supabase (`connected` / `not_configured` / `error`) tanpa mengekspos kredensial.
- **Halaman Status**: `/status` menampilkan ringkasan status koneksi untuk pengguna.

---

## 7. Backup & Uji Pemulihan Database

1. **Backup Berkala**:
   - Gunakan fitur **Database Backups** di Supabase, atau ekspor berkala dengan `pg_dump` (menggunakan connection string PostgreSQL dari menu **Connect → Direct** di Supabase):
     ```bash
     pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --file=stokin_backup_$(date +%Y%m%d).dump
     ```
2. **Uji Pemulihan (Restore Drill)**:
   - Lakukan uji pemulihan ke database/project uji terpisah menggunakan `pg_restore`:
     ```bash
     pg_restore --dbname="$SUPABASE_STAGING_DB_URL" --no-owner --clean --if-exists stokin_backup_YYYYMMDD.dump
     ```
   - Verifikasi jumlah baris pada tabel `stores`, `licenses`, `categories`, `products`, dan `stock_movements`, serta pastikan fungsi RPC dan RLS tetap aktif setelah pemulihan.
