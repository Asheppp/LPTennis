# Catatan Keputusan Teknis (DECISIONS.md)

Catatan keputusan teknis dan klarifikasi yang tidak tertulis rinci di `docs/PRD.md` dan `docs/DESIGN.md`.

---

## 2026-12-04 — Penempatan Dokumen & Aset Logo (`public/lp-logo.png`)

- **Keputusan:** Memindahkan `PRD.md` dan `DESIGN.md` ke folder `docs/` tanpa mengubah isinya, dan mengonversi `logo.PNG` (2686×2686 RGBA) menjadi `public/lp-logo.png` berukuran 256×256 PNG transparan.
- **Alasan:** Menyesuaikan dengan `DESIGN.md` bagian 1 (`lp-logo.png` 256×256 transparan) dan instruksi penempatan awal.

## 2026-12-04 — Alur Checkout Tamu, Refund/Komisi per Venue, dan PostgreSQL Eksternal

- **Keputusan (konfirmasi pemilik produk):**
  1. Pemain boleh booking sebagai tamu cukup dengan nama + nomor WhatsApp (`bookings.user_id` bersifat opsional; ditautkan jika login).
  2. Kebijakan refund (mis. batas reschedule & persentase refund) serta skema komisi/langganan diatur per venue pada tabel `venues`.
  3. Koneksi PostgreSQL mulai Tahap 1 menggunakan URL PostgreSQL eksternal (mis. Supabase/Neon) melalui `.env`.
- **Alasan:** Menjawab pertanyaan terbuka di `PRD.md` bagian 14 sebelum desain skema Prisma agar struktur data konsisten sejak Tahap 1.

## 2026-12-04 — Rekonsiliasi Perbedaan Dokumen vs Prompt

1. **Kontak venue `info_saja`:** `PRD.md` bagian 9 menyebut venue `"info saja"` memiliki tombol WhatsApp ke kontak resmi, sedangkan `PRD.md` bagian 6 dan aturan keamanan melarang menampilkan kontak sebelum diverifikasi admin. **Keputusan:** Kontak publik (termasuk tombol WhatsApp pada venue `info_saja`) hanya ditampilkan bila `terverifikasi = true`. Kontak venue belum terverifikasi hanya tampil di Dashboard Admin untuk proses verifikasi/outreach.
2. **Hero slide dengan foto placeholder (Tahap 1 & 6 vs `PRD.md` §7.1):** `PRD.md` §7.1 mensyaratkan venue hero adalah mitra terverifikasi yang memiliki foto asli. **Keputusan:** Logika query hero selalu memfilter `status = 'mitra'`, `terverifikasi = true`, `unggulan = true`, dan memiliki `venue_photos` kategori `lapangan`. Untuk lingkungan development/seed, placeholder foto lokal yang tersimpan di `venue_photos` dianggap memenuhi syarat foto agar hero dapat diuji.
3. **Menu Dashboard Mitra P2 (`DESIGN.md` §6.3 vs cakupan):** `DESIGN.md` §6.3 mencantumkan menu `Promo & voucher` (M-09, P2), sedangkan cakupan saat ini mengecualikan fitur promo (P2). **Keputusan:** Fokus pada fitur P0/P1 (`M-01` s/d `M-08`, `M-10`) dan menunda fitur promo P2.
4. **Aturan jam operasional & prime time (`DESIGN.md` §6.2 vs `PRD.md` §8):** `DESIGN.md` §6.2 mencontohkan grid tetap `06.00–21.00` dengan prime time tetap (akhir pekan seharian, hari kerja ≥ 16.00). **Keputusan:** Sistem memakai tabel dinamis `price_rules` dan kolom `venues.jam_buka` / `venues.jam_tutup` sesuai `PRD.md` §8, dengan aturan `DESIGN.md` §6.2 sebagai konfigurasi awal pada data seed.

## 2026-12-04 — Pilihan Stack Tahap 0

- **Tailwind CSS v4 (`@theme inline` + CSS variables):** Seluruh token warna, radius, spasi, durasi, dan easing dari `DESIGN.md` didefinisikan sebagai CSS variables di `:root` dan dipetakan via `@theme` di `src/app/globals.css`, sehingga komponen tidak pernah menulis kode warna hex secara langsung.
- **Prisma 6 (`^6.19.0`):** Dipilih dibanding Prisma 8 RC untuk stabilitas produksi dan kompatibilitas standar dengan PostgreSQL eksternal (Supabase/Neon).
- **Ikon SVG garis (`strokeWidth={2}`):** Membuat komponen ikon SVG terpusat di `src/components/ui/icons.tsx` sesuai `DESIGN.md` §5 agar seragam dan tanpa emoji.
- **Nilai token pendukung di `DESIGN.md` §5 & §9:**
  - Garis slot kosong (`#93A7C0` di `DESIGN.md` §5) didaftarkan sebagai token `slot-empty-border`.
  - Bayangan header scroll (`rgba(11, 37, 69, 0.15)` di `DESIGN.md` §9.4) didaftarkan sebagai token `--shadow-header`.
  - Warna permukaan lapangan (`#2C6FB7`, `#C2643A`, `#3E8E5A`, `#1E3A66` di `DESIGN.md` §2) didaftarkan sebagai token `surface-hard`, `surface-clay`, `surface-grass`, dan `surface-indoor`.

## 2026-12-05 — Server PostgreSQL Lokal untuk Dev (`prisma dev`) & Tipe Tanggal WIB

- **Database dev lokal (`npx prisma dev -n lp-tennis`):** Karena `psql` dan `docker` tidak terpasang di mesin lokal dan `.env` belum diisi URL eksternal, pengembangan lokal menggunakan server PostgreSQL bawaan Prisma (`npx prisma dev -n lp-tennis`, port utama `51217` dengan `?pgbouncer=true` pada `DATABASE_URL` dan port shadow DB `51218` pada `SHADOW_DATABASE_URL`). Untuk produksi/staging (Supabase/Neon), cukup mengganti `DATABASE_URL`, `DIRECT_URL`, dan `SHADOW_DATABASE_URL` di `.env` sesuai `.env.example`.
- **Tanggal kalender WIB (`@db.Date`):** Kolom `tanggal` pada `bookings`, `booking_slots`, dan `slot_blocks` disimpan sebagai `DATE` (`@db.Date`) yang dikonversi lewat helper `wibDateStringToDbDate` / `dbDateToWibDateString` (`src/lib/timezone.ts`), sedangkan timestamp seperti `dikunci_sampai`, `dibayar_pada`, `created_at` disimpan sebagai UTC dan ditampilkan dalam WIB (`Asia/Jakarta`).

## 2026-12-05 — Pemetaan Field Import Data 19 Venue Semarang (`venues-semarang.json`)

- **Kolom baru di tabel `venues`:**
  - `kode_pos` (`kodePos String?`) ← `kode_pos`
  - `google_place_id` (`googlePlaceId String?`) ← `google_place_id`
  - `prioritas_kemitraan` (`prioritasKemitraan Int?`) ← `prioritas_kemitraan`
  - `bisa_booking` (`bisaBooking Boolean @default(false)`) ← `bisa_booking` (`true` untuk venue mitra terverifikasi demo `[Venue A]`–`[Venue F]`, `false` untuk 19 venue Semarang yang belum bermitra)
  - `catatan` (`catatan String?`) ← `catatan`
  - `ringkasan_lapangan` (`ringkasanLapangan String?`) ← ringkasan dari `lapangan.jumlah` & `lapangan.rincian` bila jumlah tidak diketahui (`null`)
- **Penyesuaian nullable tanpa mengganti nama kolom:**
  - `venues.jam_buka` dan `venues.jam_tutup` diubah menjadi nullable (`Int?`) karena `jam_operasional: null` di `venues-semarang.json` berarti jam belum diketahui/tidak konsisten (bukan `0`).
  - `courts.permukaan` diubah menjadi nullable (`CourtSurface?`) karena beberapa venue di JSON memiliki jumlah lapangan yang diketahui tetapi `permukaan: null` (mis. `Lapangan Tenis RSJ Gondo Amino`).
- **Field JSON yang tidak disimpan sebagai kolom terpisah:**
  - `kota`: seluruh data cakupan adalah Kota Semarang.
  - `harga_per_jam`, `kontak_resmi`, `foto`: sengaja `null`/`[]` di JSON sehingga tidak dibuat baris `price_rules`, `addons`, `venue_photos`, atau kontak pada seed Semarang.
- **Pemisahan data contoh & Semarang (`SEED_MODE`):**
  - `SEED_MODE=demo|semarang|all` (default `all` di development, `semarang` di production).
  - `npm run seed:semarang` menjalankan `prisma/seed-venues-semarang.ts` secara idempoten lewat `upsert` berdasarkan `slug`.
