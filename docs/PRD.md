# PRD — STOKIN

Sistem pencatatan stok barang dan transaksi penjualan berbasis PWA.
Versi 1.1

---

## 0. Instruksi Utama untuk AI Agent

**KERJAKAN HANYA MVP (bagian 5).** Fitur Fase 2 (bagian 8) adalah informasi agar arsitektur siap dikembangkan.
**DILARANG** membuat kode, halaman, menu, atau tabel Fase 2 sebelum pemilik proyek memintanya.

- **WAJIB** = harus dipenuhi. **DILARANG** = tidak boleh dilakukan.
- **[ASUMSI]** = usulan sementara; konfirmasi sebelum dikerjakan.
- ID seperti `F-PRD-01` dipakai di laporan dan commit.

Aturan kerja:
1. Periksa repository sebelum mengubah file. DILARANG menginisialisasi ulang proyek yang sudah ada.
2. Kerjakan **satu tahap** (bagian 9), verifikasi, laporkan, lalu berhenti menunggu persetujuan.
3. DILARANG mengganti stack atau menambah fitur di luar PRD tanpa persetujuan.
4. Jelaskan dampak tabel, relasi, constraint, dan indeks sebelum mengubah schema.
5. Ubah stok hanya lewat operasi atomik di database dengan idempotency key.
6. Terapkan RLS dan validasi server pada semua data toko.
7. DILARANG menaruh Service Role Key atau secret di client.
8. DILARANG membuat tombol atau menu palsu.
9. DILARANG mengklaim offline/sinkronisasi berfungsi sebelum diuji.
10. Jika ada hal belum jelas yang memengaruhi arsitektur, keamanan, data, atau alur bisnis, tanyakan dulu.
11. Jika kode lama bertentangan dengan PRD, jelaskan dan minta persetujuan. DILARANG menghapus data.

---

## 1. Ringkasan Produk

- **Target:** UMKM toko kelontong dan sembako di Kota Tegal.
- **Platform:** PWA, responsif, di Google Chrome dan Microsoft Edge pada Windows dan Android.
- **Bahasa antarmuka:** Bahasa Indonesia.
- **Pendekatan:** Offline-First untuk operasi yang didukung.
- **Paket:** Basic (Rp1.000.000) dan Pro (Rp1.750.000), beli satu kali. Harga rencana, dapat berubah.

## 2. Stack Teknologi

Next.js (App Router), TypeScript, Tailwind CSS, Supabase PostgreSQL, Supabase Auth, IndexedDB, Service Worker, Web App Manifest.
Server: Route Handlers / server-side Next.js. Hosting: Vercel atau VPS yang mendukung Next.js (HTTPS).
Development lokal memakai Node.js. Laragon/MySQL bukan runtime Stokin.

## 3. Aturan Bisnis

| Topik | Keputusan |
|---|---|
| Lisensi | Satu lisensi = satu toko + satu akun pemilik; jumlah perangkat tidak dibatasi |
| Pengguna | MVP hanya akun pemilik dengan akses penuh |
| Toko | Satu akun mengelola satu toko |
| Registrasi | Terbuka, dengan verifikasi email dan reset kata sandi via email |
| Stok negatif | Tidak diperbolehkan |
| Kuantitas | Bilangan bulat atau desimal (contoh 0,5 kg; 1,5 liter) |
| Koreksi salah catat | Penyesuaian stok dengan alasan; riwayat tidak dihapus |
| Masa lisensi | Tidak kedaluwarsa |

**Layanan berbiaya terpisah dari lisensi:** hosting dan database dapat disertakan untuk periode tertentu lalu diperpanjang. Pembaruan diberikan selama periode dukungan; dukungan dan pemeliharaan mengikuti kesepakatan.

## 4. Pembagian Fitur per Paket dan Fase

| Fitur | Basic | Pro | Dikerjakan |
|---|:---:|:---:|---|
| Autentikasi dan profil toko | ✅ | ✅ | MVP |
| Aktivasi lisensi | ✅ | ✅ | MVP |
| Dashboard persediaan | ✅ | ✅ | MVP |
| Kategori dan produk | ✅ | ✅ | MVP |
| Stok masuk, keluar, penyesuaian | ✅ | ✅ | MVP |
| Riwayat stok dan stok minimum | ✅ | ✅ | MVP |
| Laporan persediaan | ✅ | ✅ | MVP |
| PWA dan stok masuk/keluar offline | ✅ | ✅ | MVP |
| Supplier dan pencatatan pembelian | ❌ | ✅ | Fase 2 |
| POS (termasuk offline) | ❌ | ✅ | Fase 2 |
| Laporan penjualan | ❌ | ✅ | Fase 2 |
| Cetak struk dan printer thermal | ❌ | ✅ | Fase 2 |
| Pembatalan dan retur | ❌ | ✅ [ASUMSI] | Fase 2 |
| Akun pegawai, multi-toko, ekspor PDF/Excel | Belum ditentukan | Belum ditentukan | Pengembangan lanjutan |

---

## 5. Kebutuhan MVP

### 5.1 Autentikasi, Toko, Lisensi
- `F-AUTH-01` Registrasi mandiri dan verifikasi email.
- `F-AUTH-02` Login, logout, reset kata sandi via email.
- `F-AUTH-03` Pemilik mengisi profil toko (nama, alamat, kontak).
- `F-AUTH-04` Pemilik mengaktifkan lisensi yang dimiliki. [ASUMSI] memakai kode lisensi sekali pakai yang dibuat admin Stokin langsung di Supabase; halaman admin belum dibuat.
- `F-AUTH-05` [ASUMSI] Tanpa lisensi aktif, pengguna hanya dapat membuka profil toko dan aktivasi.
- `F-AUTH-06` Tampilan untuk sesi berakhir, akun tidak aktif, lisensi tidak valid.
- `F-AUTH-07` Data dibatasi per toko dengan RLS.

### 5.2 Dashboard
- `F-DSH-01` Jumlah produk dan ringkasan persediaan.
- `F-DSH-02` Daftar/indikator produk stok menipis.

### 5.3 Kategori dan Produk
- `F-CAT-01` Tambah, lihat, ubah, hapus kategori.
- `F-CAT-02` Kategori yang dipakai tidak boleh dihapus tanpa mengganti kategori produknya.
- `F-PRD-01` Field: nama, kode/SKU (opsional), kategori, satuan, harga jual [ASUMSI: opsional di MVP], stok, stok minimum, status aktif.
- `F-PRD-02` Tambah, lihat, ubah, cari, filter.
- `F-PRD-03` Nama wajib; angka tidak boleh negatif; kuantitas mendukung desimal (`numeric(12,3)`, bukan integer atau float).
- `F-PRD-04` Produk yang punya riwayat diarsipkan, bukan dihapus permanen.
- `F-PRD-05` Stok awal produk dicatat sebagai mutasi stok masuk.

### 5.4 Pergerakan Stok
- `F-STK-01` Stok masuk: produk, jumlah (> 0), tanggal, keterangan.
- `F-STK-02` Stok keluar: field sama; ditolak jika melebihi stok tersedia.
- `F-STK-03` Penyesuaian: menambah atau mengurangi, alasan wajib; hasil tidak boleh negatif.
- `F-STK-04` Setiap perubahan membuat mutasi: nomor transaksi, toko, produk, jenis, jumlah, satuan, tanggal, pengguna, keterangan.
- `F-STK-05` Mutasi tidak dapat diubah atau dihapus.
- `F-STK-06` Simpan mutasi dan perbarui stok dalam satu transaksi database (RPC).

**Nomor transaksi** (dibuat **server**, urut per toko, per jenis, per hari, zona waktu Asia/Jakarta):
- `STK-IN-YYYYMMDD-0001`
- `STK-OUT-YYYYMMDD-0001`
- `STK-ADJ-YYYYMMDD-0001` [ASUMSI] untuk penyesuaian

Data offline memakai UUID lokal dan label "menunggu nomor" sampai tersinkron, agar dua perangkat tidak membuat nomor yang sama.

### 5.5 Stok Minimum
- `F-MIN-01` Diatur per produk.
- `F-MIN-02` Tandai jika `stok <= stok_minimum`.
- `F-MIN-03` Push notification tidak termasuk MVP.

### 5.6 Laporan
- `F-RPT-01` Laporan stok barang.
- `F-RPT-02` Riwayat pergerakan stok dengan filter periode dan pencarian.
- Ditampilkan di halaman sistem; tanpa ekspor dan tanpa cetak.

### 5.7 PWA dan Offline
- `F-OFF-01` Aplikasi dapat dipasang; app shell terbuka saat offline.
- `F-OFF-02` Offline: **hanya** stok masuk dan stok keluar, untuk produk yang sudah tersimpan di perangkat. [ASUMSI] penyesuaian, produk, dan kategori butuh online.
- `F-OFF-03` Operasi disimpan di IndexedDB dengan UUID dan status `pending`, `synced`, `failed`, atau `conflict`.
- `F-OFF-04` Tampilkan status koneksi, jumlah data belum tersinkron, dan perbedaan stok server dengan perkiraan lokal.
- `F-OFF-05` Saat online, kirim antrean sesuai urutan pencatatan; server memvalidasi ulang akun, lisensi, data, dan stok.
- `F-OFF-06` UUID yang sama hanya diterapkan satu kali.
- `F-OFF-07` Kirim operasi (contoh "keluar 2"), DILARANG menimpa saldo stok server.
- `F-OFF-08` Konflik (contoh stok server tidak cukup): jangan terapkan, beri tahu pengguna, sediakan pilihan ubah jumlah atau batalkan antrean.
- `F-OFF-09` Data pending tidak boleh hilang saat logout atau sesi berakhir tanpa peringatan.

Login pertama, aktivasi lisensi, dan sinkronisasi tetap butuh internet.

### 5.8 Halaman MVP
Registrasi, Verifikasi Email, Login, Reset Kata Sandi, Aktivasi Lisensi, Profil Toko, Dashboard, Produk, Kategori, Stok Masuk, Stok Keluar, Penyesuaian, Riwayat Stok, Stok Minimum, Laporan, Status Sinkronisasi.

### 5.9 Tabel MVP
`profiles`, `stores` (termasuk pengaturan toko), `licenses`, `categories`, `products`, `stock_movements`.
Antrean offline ada di IndexedDB; idempotensi lewat UUID unik pada `stock_movements`.

- Semua data toko memiliki `store_id`.
- `stores` memiliki satu pemilik (unik), sesuai aturan satu akun satu toko.
- `products.stock` hanya berubah lewat fungsi mutasi stok.
- Paket lisensi (`basic`/`pro`) disimpan sejak awal agar Fase 2 tinggal membuka fitur.

---

## 6. Kebutuhan Nonfungsional

- RLS pada semua tabel; validasi di server; kredensial di environment variables.
- Tidak menyimpan kata sandi/rahasia di IndexedDB; log tanpa kredensial atau data pribadi.
- State: loading, empty, success, error, offline, pending-sync.
- Pagination/pencarian server-side.
- Kode modular dan komponen reusable.
- README berisi konfigurasi, migrasi, menjalankan lokal, deployment, backup.

## 7. Kriteria Penerimaan MVP

- [ ] `AC-01` Registrasi, verifikasi, login, reset sandi berfungsi.
- [ ] `AC-02` Toko A tidak dapat membaca/mengubah data toko B.
- [ ] `AC-03` Lisensi aktif membuka fitur; satu lisensi tidak bisa dipakai dua toko.
- [ ] `AC-04` Kategori dan produk dapat dikelola; input tidak valid ditolak.
- [ ] `AC-05` Kuantitas desimal dihitung tepat.
- [ ] `AC-06` Stok masuk/keluar/penyesuaian mengubah stok dan membuat mutasi.
- [ ] `AC-07` Stok tidak pernah negatif, termasuk saat dua permintaan bersamaan.
- [ ] `AC-08` Gagal menyimpan tidak mengubah stok.
- [ ] `AC-09` Stok minimum terdeteksi tepat pada batas.
- [ ] `AC-10` Laporan sesuai dengan mutasi.
- [ ] `AC-11` PWA dapat dipasang di Chrome/Edge (Windows dan Android).
- [ ] `AC-12` Stok masuk/keluar offline tersimpan dan tersinkron tanpa duplikasi.
- [ ] `AC-13` Konflik dua perangkat diberitahukan dan dapat diselesaikan.

---

## 8. Fase 2 — Paket Pro (JANGAN DIKERJAKAN SEKARANG)

Mulai hanya jika diminta, setelah MVP lulus bagian 7. Basic tidak boleh mengakses fitur ini, baik di UI maupun di server/database.

- **Supplier:** tambah, lihat, ubah, cari, nonaktifkan; nama dan kontak wajib, alamat dan catatan opsional.
- **Pembelian:** pencatatan pembelian dari supplier yang otomatis menambah stok.
- **POS:** pilih produk dan jumlah, harga, subtotal, total, pembayaran. Simpan transaksi dan kurangi stok secara atomik dengan ID unik. Detail menyimpan harga saat transaksi.
- **POS offline:** validasi ulang stok saat sinkronisasi; konflik diselesaikan pengguna.
- **Laporan penjualan:** filter periode, total transaksi dan penjualan.
- **Struk:** identitas toko, nomor, tanggal/waktu, barang, jumlah, harga, subtotal, total. Uji printer thermal di perangkat target.
- **Pembatalan/retur:** transaksi khusus yang otomatis menyesuaikan stok; riwayat tetap ada.
- **Tabel tambahan:** `suppliers`, `purchases`, `purchase_items`, `sales`, `sale_items`.

Putuskan saat Fase 2 dimulai: format nomor penjualan, aturan detail retur, model printer.

---

## 9. Tahapan Pengerjaan MVP

**Tahap 1 — Fondasi**
- [ ] Next.js, TypeScript, Tailwind, struktur folder
- [ ] Koneksi Supabase, environment variables
- [ ] Layout responsif dan navigasi (hanya halaman yang sudah ada)

**Tahap 2 — Database, Auth, Lisensi**
- [ ] Schema dan RLS
- [ ] Registrasi, verifikasi, login, reset sandi
- [ ] Profil toko dan aktivasi lisensi

**Tahap 3 — Produk**
- [ ] Kategori dan produk
- [ ] Fungsi mutasi stok atomik dan idempoten (dipakai stok awal dan Tahap 4–5)

**Tahap 4 — Stok dan Laporan**
- [ ] Stok masuk, keluar, penyesuaian, riwayat
- [ ] Stok minimum, dashboard, laporan

**Tahap 5 — PWA dan Offline**
- [ ] Manifest, Service Worker, IndexedDB
- [ ] Sinkronisasi dan penanganan konflik

**Tahap 6 — Pengujian dan Deployment**
- [ ] Semua kriteria bagian 7
- [ ] Deployment HTTPS, backup dan uji pemulihan, monitoring

Setiap tahap: jalankan TypeScript check, lint, dan test.

## 10. Format Laporan Tiap Tahap

Ringkasan perubahan, ID fitur yang selesai, file penting, migrasi, perintah uji dan hasilnya, risiko/asumsi, langkah berikutnya.
