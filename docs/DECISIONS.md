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

## 2026-12-05 — Mode prototipe tanpa backend (branch `prototype-dummy`)

Sesuai PRD §1.1 dan permintaan revisi: website berjalan tanpa database, server, atau layanan luar.
`main` tidak diubah; semua perubahan ada di branch `prototype-dummy`.

### Yang dihapus

- **Prisma** (`@prisma/client`, `prisma`, folder `prisma/`, `src/lib/prisma.ts`, skrip `prisma:*`
  dan `seed:*`) beserta `tsx` yang hanya dipakai untuk seed. `zod` juga dihapus karena validasi
  sekarang ada di fungsi store.
- **Auth.js** (`next-auth`, `src/lib/auth.ts`, `api-auth.ts`, `password.ts`, provider sesi,
  `types/next-auth.d.ts`) diganti sesi demo di localStorage (`src/lib/store/auth.ts`).
- **Semua API route** (`src/app/api/**`: auth, bookings, cron pelepas kunci, webhook pembayaran,
  mitra, admin, slot venue). Static export tidak mendukung route handler yang membaca request.
- **PaymentProvider** (mock & Xendit) dan **Notifier** (console) diganti simulasi di halaman
  pembayaran dan notifikasi toast.
- **Environment variable**: tidak ada yang dipakai lagi, jadi `.env.example` dihapus. File `.env`
  lokal (di-gitignore) tidak disentuh dan tidak dibaca.
- **Tes yang butuh database**: `booking-constraint`, `booking-flow`, `mitra`, `admin`,
  `venue-queries`, `semarang-import` (Vitest) serta `admin`, `mitra-walkin`, `booking-concurrency`,
  `semarang-venues` (Playwright). Penggantinya: `store-*.test.ts` dan `e2e/demo-flow.spec.ts`.

### Lapisan data

- `src/data/` berisi data statis: 19 venue dari `venues-semarang.json` (8 venue prioritas 1 bisa
  booking dan terverifikasi, 5 di antaranya unggulan), fasilitas, 4 akun demo (password
  `demo123`), dan generator ±40 booking contoh untuk 7 hari ke depan.
- Field yang kosong di JSON (harga, lapangan, parkir, fasilitas, add-on) diisi deterministik dari
  hash slug: off-peak Rp 80–150 rb, prime time Rp 120–250 rb, lapangan indoor +Rp 20 rb.
- `src/lib/store/` adalah satu-satunya pintu data. Perubahan pengguna disimpan per kunci
  `lptennis:*` (`venue-overrides`, `venues-baru`, `bookings`, `booking-updates`, `slot-blocks`,
  `users`, `session`, `pengajuan-venue`, `payout-updates`, `banner-prototipe-ditutup`), dibaca
  dengan `useSyncExternalStore`, dan disinkronkan antar tab lewat event `storage`.
- Booking contoh dibuat ulang dari tanggal hari ini setiap kali dibuka, jadi perubahannya
  (check-in, refund, reschedule) disimpan terpisah di `booking-updates` berdasarkan kode.

### Keputusan interpretasi

1. **Isi slot ±30% berlaku untuk semua slot** yang tidak ditempati booking/blokir, bukan hanya
   tanggal tanpa data. Booking contoh (±40 untuk 8 venue × 7 hari) terlalu jarang untuk membuat
   jadwal terlihat realistis. Hash `slug|lapangan|tanggal|jam`, jadi hasilnya selalu sama. Di
   papan mitra, slot ini tampil sebagai "Terisi (contoh, di luar aplikasi)".
2. **QR memakai library `qrcode`** yang sudah terpasang (bukan `qrcode.react`), dibuat di browser.
3. **Rute dengan kode dinamis memakai query string**: `/pembayaran?kode=…` dan `/tiket?kode=…`,
   karena kode booking baru ada setelah build. `useSearchParams` dibungkus `Suspense`.
4. **Venue baru hasil pengajuan** dibuat di browser sehingga tidak punya halaman statis. Statusnya
   `draf` (hanya terlihat di admin) sampai admin menekan "Terbitkan"; setelah itu tampil di
   `/venue/baru?slug=…`. Semua tautan venue dibuat lewat `venueHref()`.
5. **Menyetujui pengajuan membuat akun mitra** dengan email pengaju dan password `demo123`,
   supaya alur pengajuan → kelola venue bisa dicoba sampai habis.
6. **Tanggal dan jam hanya dihitung di browser** (`useClientNow()` bernilai `null` saat build dan
   hydration). HTML statis membawa info venue tanpa jadwal; jadwal muncul setelah halaman terbuka.
   Ini mencegah jadwal tanggal build tersimpan di HTML dan mencegah hydration mismatch.
7. **Kunci 15 menit tanpa job terjadwal**: booking `menunggu_bayar` yang lewat `dikunciSampai`
   langsung dianggap `batal` saat dibaca (`getEffectiveStatus`), jadi slotnya otomatis lepas.
8. **Aturan 24 jam** memakai `venue.batasRescheduleJam` (default 24). Batal ≥ 24 jam sebelum main
   dapat refund penuh (simulasi); kurang dari itu tetap bisa batal tanpa refund, sesuai kebijakan
   refund contoh. Reschedule harus dengan jumlah jam yang sama; selisih harga hanya dicatat.
9. **Check-in hanya untuk booking lunas di hari main.** Kode bisa diketik atau berupa isi JSON QR
   e-tiket.
10. **Pencairan dihitung per minggu** (Senin–Minggu) dari booking online yang lunas dikurangi
    komisi venue. Walk-in tunai tidak masuk karena dibayar langsung di venue. Status: belum
    diajukan → diproses (mitra) → dicairkan (admin).
11. **Foto dari mitra** diperkecil di browser (maks. lebar 1280 px, JPEG) dan disimpan sebagai data
    URL, dengan batas ±600 KB per foto supaya muat di localStorage.
12. **Banner prototipe** disembunyikan oleh skrip kecil di `<head>` sebelum halaman tampil bila
    sudah ditutup, supaya tidak berkedip dan tidak menggeser tata letak (CLS).
13. **Geolokasi**: tanpa izin lokasi, jarak dihitung dari Simpang Lima dengan label "dari pusat
    kota".
14. **`trailingSlash: true`** pada static export supaya setiap halaman menjadi `…/index.html` yang
    bisa disajikan hosting statis apa pun. `npm start` menjalankan `scripts/serve-out.mjs`, server
    statis kecil tanpa dependensi, karena `next start` tidak berlaku untuk static export.

## 2026-12-05 — Penyimpanan penuh, batas foto, metadata pratinjau, dan styleguide

- **Dokumen:** `docs/PRD.md` diganti versi 0.3 (dengan §1.1 Mode prototipe) dan
  `docs/PROMPT-MODE-DUMMY.md` disimpan sebagai rujukan. `CLAUDE.md` di root merangkum aturan
  project dan merujuk `AGENTS.md`.
- **`writeKey` mengembalikan status.** `{ ok: true }` atau `{ ok: false, reason: 'quota' | 'blocked' }`.
  Saat gagal, tidak ada yang diubah (memori juga tidak), jadi data lama tetap utuh dan layar tidak
  menampilkan perubahan yang sebenarnya tidak tersimpan. Kalau localStorage memang tidak
  tersedia, data tetap disimpan di memori dan dianggap berhasil (perilaku lama).
- **`updateDemoState` melempar `StorageFullError`** bila penulisan gagal. Semua error yang
  pesannya aman untuk pengguna sekarang turunan `DemoError` (`src/lib/store/errors.ts`):
  `BookingError`, `MitraError`, `AdminError`, `AuthError`, `StorageFullError`. UI memakai
  `errorMessage(err, fallback)`; aksi tombol yang sebelumnya tanpa `try/catch` (buka blokir,
  tandai lunas, hapus foto, batal booking di halaman bayar, pencairan admin) memakai
  `runAction()` sehingga toast sukses hanya muncul bila berhasil.
- **Batas foto 300 KB setelah kompresi** (`MAX_PHOTO_BYTES`), dihitung dari ukuran berkas asli
  data URL base64, bukan panjang string. Sebelumnya batasnya 600.000 karakter (sekitar 440 KB).
  Alasan: localStorage umumnya hanya sekitar 5 MB untuk seluruh data demo. Kompresi di browser
  mencoba 1280/960/720/560 px; bila masih terlalu besar, pesan menyebut ukuran dan batasnya.
- **Metadata Open Graph & Twitter** di root layout dengan `public/og.png` 1200×630. Gambar
  dibuat oleh `scripts/generate-og.mjs` dari `public/lp-logo.png` dan warna DESIGN.md
  (lapangan dan papan jadwal digambar CSS, tanpa foto pihak lain). `metadataBase` memakai
  `NEXT_PUBLIC_SITE_URL` bila diisi, selain itu `http://localhost:3000`. Variabel ini opsional,
  karena static export tidak tahu domain hosting saat build.
- **`/styleguide`** diberi `robots: noindex, nofollow` dan tautan "Panduan Desain" di footer
  dihapus. Halaman tetap bisa dibuka langsung lewat URL dan tetap diuji e2e.

## 2026-12-05 — Foto venue dari halaman publik

- **Sumber:** daftar foto dari pemilik project (`venues-semarang-foto.json`), diambil dari halaman
  publik AYO Indonesia, Trip.com, Saraga, dan BPPLOP Jateng. Foto **diunduh dan disimpan lokal**
  di `public/venues/{slug}/` (diperkecil ke maks. 1600 px, JPEG q78), bukan hotlink. Aturan meta
  di `venues-semarang.json` diperbarui: harga dan kontak tetap kosong, foto boleh dengan kredit.
- **Disaring manual.** Dari 16 foto, 5 tidak dipakai karena bukan foto lapangan atau menyesatkan:
  Tambora (makanan), UTC (grafis promo berharga asli Rp100.000/jam dan foto dessert), Jagalan
  (placeholder Trip.com), Srondol (rumah dari dalam mobil). Hasilnya 11 foto untuk 10 venue;
  9 venue lain tetap memakai ilustrasi permukaan lapangan.
- **Kredit selalu tampil.** Entri `foto` di JSON menyimpan `file`, `alt`, `kategori`,
  `source_url`, dan `source_title`. `PhotoRecord.sumber` (`{ nama, url }`) diteruskan ke galeri
  ("Foto dari halaman publik … · hanya untuk ilustrasi prototipe", tautan `nofollow`), modal
  galeri, dan hero beranda ("Foto: Saraga"). Kartu daftar venue tidak menampilkan kredit karena
  hanya thumbnail yang menaut ke halaman venue berkredit.
- **Hak cipta:** foto milik pihak lain; dipakai hanya untuk prototipe tugas. Sebelum dipublikasikan
  untuk umum, ganti dengan foto dari pengelola venue atau minta izin pemilik foto.
- **Galeri menyesuaikan jumlah foto.** Grid 2fr/1fr/1fr (DESIGN.md §5) hanya untuk 4+ foto;
  1 foto memakai satu kolom penuh, 2–3 foto memakai 2fr/1fr, supaya tidak ada ruang kosong.
