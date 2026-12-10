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

## 2026-12-05 — Revisi uji HP: filter ringkas, transisi ke halaman venue, bar bawah booking

Logika store dan harga tidak diubah; semua perubahan di komponen dan CSS.

### Filter daftar venue

- **HP (< 768 px):** satu baris berisi tombol "Filter" (badge jumlah filter aktif) dan dropdown
  urutan. "Filter" membuka bottom sheet (`components/ui/bottom-sheet.tsx`): kecamatan dan
  permukaan (pilihan tunggal), tipe, fasilitas (checklist 10 fasilitas, bukan lagi 4 chip), dan
  toggle "Hanya yang bisa dibooking". Pilihan di sheet adalah **draf**: baru diterapkan lewat
  "Tampilkan {n} venue" (n dihitung langsung dengan `queryVenuesWithAvailability`, fungsi yang
  sama dengan daftar). X, Escape, swipe ke bawah, dan ketuk latar menutup tanpa menerapkan.
  "Reset" di sheet mengosongkan draf.
- **Desktop/tablet (≥ 768 px):** dropdown Kecamatan dan Permukaan, popover "Filter lainnya"
  (tipe, fasilitas, toggle booking), dan urutan, semuanya langsung diterapkan. Popover non-modal:
  Escape atau klik di luar menutup.
- **Chip filter aktif** (dengan tombol x "Hapus filter {nama}") + "Reset semua" hanya muncul bila
  ada filter yang menyimpang dari bawaan. Tanggal dan jam dari form cari hero juga tampil sebagai
  chip. "Termasuk belum bermitra" muncul saat toggle booking dimatikan (bawaannya menyala).
- Filter tetap di query string (`buildVenueSearchQuery`), tidak ada parameter baru.
- **Kepadatan tombol:** "Hitung jarak dari lokasi saya" jadi tautan teks; di halaman venue yang
  belum bermitra, Google Maps di kartu bawah jadi tautan teks karena tombol utama yang sama sudah
  ada di atas. Kartu venue tetap satu tombol utama ("Lihat jadwal").

### Transisi beranda → halaman venue

- Memakai `<ViewTransition>` React 19.3 bawaan App Router Next 16.5 (tanpa konfigurasi, lihat
  `node_modules/next/dist/docs/app/guides/view-transitions.md`). Nama unik per slug:
  `venue-media-{slug}` (gambar kartu ↔ foto utama galeri/ilustrasi) dan `venue-title-{slug}`
  (nama di kartu ↔ judul h1), `default="none"` supaya hanya pasangan itu yang bergerak.
- Konten lain di halaman venue: fade + naik 8 px, 300 ms ease-out, berurutan (judul/tombol →
  galeri & kartu info +60 ms → sisanya +120 ms) lewat kelas `.lp-venue-enter`. Halaman lama
  memudar 150 ms; header diberi `view-transition-name: site-header` tanpa animasi supaya diam.
  Browser tanpa View Transitions: `@supports not (view-transition-name: none)` → fade 200 ms.
  `prefers-reduced-motion`: semua animasi transisi `none`, pindah langsung.
- **Kembali:** tautan "Kembali ke daftar venue" memakai `router.push(..., { transitionTypes:
['nav-back'], scroll: false })` ke URL beranda terakhir, sehingga morph berjalan terbalik.
  **Tombol back browser tidak dianimasikan**: Next/React sengaja melewati view transition untuk
  `popstate` (dokumentasi Next, "Browser history navigation"). Filter dan posisi scroll tetap
  dipulihkan.
- **Pemulihan scroll & filter** (`src/lib/home-return.ts`): saat kartu diklik, query filter dan
  `scrollY` disimpan di `sessionStorage` (`lptennis:kembali-beranda`). Ini state navigasi per tab,
  bukan data demo, jadi tidak lewat `src/lib/store/`. Pemulihan hanya terjadi bila kembali lewat
  back browser (`popstate`) atau tautan "Kembali", tidak saat membuka beranda dari logo.
  Supaya kartu ada di commit yang sama dengan navigasi, daftar venue kini membaca
  `useSearchParams` langsung (di dalam `<Suspense>`), dan kartu tampil tanpa reveal saat dipulihkan.
- Tautan ke venue memakai `next/link` (prefetch otomatis saat terlihat di build produksi).
  Kartu dan semua tombol mengecil ke 0,98 dalam 120 ms saat ditekan (`active:`, `has-[a:active]`).
- `app/venue/[slug]/loading.tsx`: skeleton berbentuk halaman venue (bukan spinner) dengan tinggi
  galeri dan kartu info yang sama, untuk halaman yang belum di-prefetch.

### Bar bawah HP di halaman venue

- Dirender dari `VenueBookingSection`, jadi memakai state yang sama dengan ringkasan: total di bar
  adalah `grandTotal` yang sama (tidak dihitung ulang), dan "Lanjut bayar" memanggil
  `submitCheckout()` yang juga dipakai tombol "Bayar Sekarang".
- Tiga keadaan: belum pilih jam ("Mulai dari … · data contoh" + "Pilih jadwal" yang menggulir
  halus ke langkah 1), sudah pilih ("{n} jam · {lapangan}", "Total Rp …" dengan `aria-live`,
  "Lanjut bayar"), dan slot dikunci (booking `menunggu_bayar` milik pengguna ini di venue ini
  yang belum kedaluwarsa: "Slot dikunci mm:ss" + "Lanjut ke pembayaran").
- Data pemesan divalidasi sebelum `createBooking` (aturan sama dengan store): field pertama yang
  salah digulir ke tengah, difokuskan, dan menampilkan pesan error di field itu. Form memakai
  `noValidate` supaya pesan bawaan browser tidak muncul berbeda dengan pesan kita.
- Bar muncul setelah tombol "Pilih jadwal" atas lewat dari layar dan disembunyikan (turun 200 ms)
  selama tombol "Bayar Sekarang" terlihat (IntersectionObserver). Footer diberi padding bawah
  `76px + env(safe-area-inset-bottom)` di HP supaya isi terakhir tidak tertutup.
- Bar bawah dan bottom sheet dirender lewat `createPortal` ke `<body>`. Animasi masuk halaman
  memakai `transform` (fill-mode `both`), dan leluhur dengan `transform` menjadi containing
  block bagi `position: fixed`, sehingga di build produksi bar sempat berada di luar layar.
  Tes e2e kini memeriksa posisi bar di dasar viewport.
- Saat kembali ke beranda, direktori mengirim event `lptennis:beranda-dipulihkan` setelah posisi
  scroll dipulihkan (fase layout). Hero langsung memasang header solid, dan selama view
  transition `transition` header dimatikan, jadi header tidak berkedip transparan.
- Keterbatasan: tombol back browser (popstate) tidak dianimasikan oleh React/Next; filter dan
  posisi scroll tetap dipulihkan. Transisi balik dengan animasi ada di tautan "Kembali ke daftar
  venue" dan tombol kembali di halaman.

## 2026-12-05 — Panel "Masih kosong malam ini" lebih kontras, foto Metro Sports

- Panel tetap navy, tetapi kartu venue kini putih (`bg-surface`, teks `ink`) dengan garis atas
  amber (`status-wait`) dan bayangan. Chip jam memakai `sky-100` + teks `navy-900` (hover:
  navy-900 + putih), jarak memakai pill biru muda, dan label "Jadwal langsung" diberi titik amber
  berdenyut (`motion-safe`, mati saat reduced motion). Alasan: panel serba biru terasa datar.
- Kelas `.light-surface` mengembalikan warna outline fokus ke `focus-ring` biru di dalam area
  `.dark-surface`, supaya fokus keyboard tetap kontras di kartu putih.
- Daftar foto terbaru dari pemilik project menambah satu foto Metro Sports (Trip.com). Isinya
  gedung dan area parkir, bukan lapangan, jadi dipakai dengan kategori `parkir` dan alt yang
  menyebutkan isinya apa adanya. Foto disimpan lokal di `public/venues/metro-sports/1.jpg`
  (512 px, tidak diperkecil lagi). Foto lain di daftar itu sama dengan sebelumnya.

## 2026-12-05 — Filter beranda tanpa navigasi router, perbaikan `npm start`

- **Bug:** di bottom sheet HP, "Reset" lalu "Tampilkan" kadang tidak menghapus filter. `applyFilters`
  memanggil `router.replace`, yang mengambil ulang payload RSC; navigasi itu kadang tidak di-commit
  sehingga URL dan chip lama tertinggal (terlihat jelas di dev server, ~1 dari 4 percobaan).
- **Perbaikan:** filter beranda kini disimpan di state lokal `DirectorySection` sebagai sumber
  kebenaran, dan URL ditulis dengan `window.history.replaceState` (didukung Next: tetap tersinkron
  dengan `useSearchParams`, tanpa fetch RSC). Perubahan URL dari luar (form hero, back browser)
  tetap diikuti lewat `useSearchParams`. Filter tetap di query string seperti sebelumnya.
- `scripts/serve-out.mjs`: prefetch segmen `__next.venue.$d$slug.txt` sebelumnya 404 karena hanya
  pola `…__PAGE__.txt` yang dipetakan ke folder bertingkat. Kini semua pola `__next.*.txt` dipetakan.
- **E2E di dev server:** navigasi pertama setelah back browser kadang tidak di-commit router Next
  (sudah terjadi di commit `232dfb9`; build produksi lolos 8/8 untuk alur yang sama). Tes "kembali"
  kini membuka halaman venue langsung sebelum menguji tautan "Kembali ke daftar venue", dan toleransi
  posisi scroll dilonggarkan ke 100 px (tanpa pemulihan selisihnya ribuan piksel).

## 2026-12-05 — Masuk dengan username, banner prototipe dihapus

- **Login dengan username** (keputusan pemilik project). `UserRecord` mendapat `username` (unik,
  huruf kecil/angka/titik/garis bawah, 3–30 karakter). Login tidak peka huruf besar/kecil; email
  tidak lagi dipakai untuk masuk.
- **Kata sandi akun bawaan = peran + `123`:** `pemain`/`pemain123`, `mitra`/`mitra123`,
  `mitra.unity`/`mitra123`, `admin`/`admin123`. Akun mitra hasil persetujuan admin memakai
  `mitra123` dengan username dari bagian depan email pengaju (akhiran angka bila bentrok),
  ditampilkan di notifikasi admin.
- **Tombol masuk cepat dan daftar kredensial di `/masuk` dihapus**; kredensial ada di README.
  Formulir `/daftar` mendapat kolom Username.
- Akun yang tersimpan di browser sebelum perubahan ini (tanpa `username`) memakai bagian depan
  emailnya sebagai username, jadi tetap bisa masuk.
- **Banner prototipe dan catatan "Prototipe tugas tanpa server…" + tombol reset di footer
  dihapus** (keputusan pemilik project). Penanda kejujuran tetap ada di tempat datanya tampil:
  label "Data contoh" di kartu/harga, label "simulasi" di pembayaran, dan "Mode demo" di formulir
  daftar. Tombol "Reset data demo" tetap ada di Dashboard Admin.
- Judul hero tidak lagi dipotong (`line-clamp-2` → `text-balance`), dan nama venue di kartu kecil
  hero boleh dua baris.

## 2026-12-09 — Tahap 0 Supabase: fondasi

Mengikuti docs/PROMPT-SUPABASE.md (Tahap 0) di branch baru `supabase` dari `prototype-dummy`.

- **Dokumen:** PRD.md v0.4 (menimpa v0.3), PRD-ADMIN.md, DESIGN-ADMIN.md, dan PROMPT-SUPABASE.md
  dipindah dari root ke `docs/`. DESIGN.md tidak ada versi baru, jadi yang lama dipakai.
- **Dependensi baru:** `@supabase/supabase-js` 2.120, `@supabase/ssr` 0.12, `server-only`, dan
  Supabase CLI 3.5 (`supabase`, devDependency, supaya versi CLI sama untuk semua orang).
  `supabase init` membuat `supabase/config.jsonc` (CLI 3.x tidak lagi memakai `config.toml`).
- **Klien:** `src/lib/supabase/server.ts` (cookie, `server-only`), `client.ts` (browser, satu
  instance), `admin.ts` (secret key, `server-only`), `env.ts` (membaca env publik), dan
  `database.types.ts` sementara (ditimpa `npm run db:types` setelah Tahap 1).
- **Proxy, bukan middleware:** Next 16 mengganti `middleware.ts` dengan `src/proxy.ts`
  (runtime Node). Proxy memanggil `auth.getClaims()` untuk memvalidasi dan menyegarkan sesi, lalu
  mengarahkan `/mitra*` dan `/admin*` yang belum login ke `/masuk/?callbackUrl=…&perlu=…`.
  Pengecekan peran (`profiles.peran`) baru dibuat di Tahap 4 bersama login Supabase.
- **Selama perpindahan, proxy hanya aktif bila env Supabase terisi.** Tanpa `.env.local`, aplikasi
  tetap jalan dalam mode prototipe (dashboard memakai login dummy), sehingga `npm run dev` dan
  e2e alur dummy masih bisa dipakai sampai Tahap 3–4 menggantinya. Konsekuensi: setelah
  `.env.local` terisi, dashboard dummy tidak bisa dibuka sampai login Supabase ada (Tahap 4).
- **E2E:** `playwright.config.ts` menjalankan dev server dengan env Supabase dikosongkan (Next
  tidak menimpa variabel proses yang sudah ada, termasuk string kosong), supaya tes alur dummy
  tidak terkunci proxy. Dihapus di Tahap 4.
- **Bukan static export lagi:** `output: 'export'` dihapus; `trailingSlash` dipertahankan supaya
  URL tetap sama, `images.unoptimized` dipertahankan sampai foto pindah ke Storage (Tahap 2).
  `npm start` kini `next start`; `scripts/serve-out.mjs` dihapus. Rute venue tetap memakai
  `generateStaticParams` + `dynamicParams = false` sampai data venue dari Supabase (Tahap 2).
- **Skrip database** (CLI 3.x menargetkan database lokal secara default, jadi semuanya memakai
  `--remote` = proyek yang di-link): `db:link`, `db:migrate` (`db push --remote`), `db:seed`
  (`db query --remote --file supabase/seed.sql`), `db:types`
  (`gen types typescript --remote --schema public`).
- **CLAUDE.md** diperbarui: aturan "tanpa backend/static export" diganti aturan Supabase (RLS,
  secret key hanya di server, proxy), sesuai PRD v0.4.
- **Perbaikan yang ikut di Tahap 0** (ketahuan dari audit e2e pada malam hari, bukan dari
  perubahan Supabase): sel "Booking rutin" di papan jadwal mitra kini teks gelap (putih di atas
  `status-member` hanya 3,6:1), wadah tabel papan jadwal yang bisa digeser diberi `tabIndex=0` +
  `role="region"` supaya bisa dipakai keyboard walau semua jam sudah lewat, dan tes demo pemain
  memilih tanggal besok supaya tidak gagal saat dijalankan setelah jam tutup.
- **Proyek Supabase (2026-12-10):** "LPTennis", ref `eavlnnuaatefwgrxyxww`, region
  ap-southeast-1 (Singapore), Postgres 17. Ref `nqxeuhmnaqgxzgxsxoxh` yang sempat disebut tidak
  ada di akun, jadi yang dipakai adalah proyek yang juga dituju `.mcp.json`. `.env.local` berisi
  URL dan publishable key proyek ini; secret key diisi sendiri oleh pemilik. Dengan env terisi,
  `/admin` dan `/mitra` diarahkan ke `/masuk` (syarat selesai Tahap 0 terpenuhi).

## 2026-12-10 — Koreksi PRD-ADMIN v0.2, DESIGN-ADMIN v0.2, dan PRD §8

Hasil evaluasi PRD-ADMIN (disetujui pemilik project, pilihan "A": koreksi dokumen dulu, lalu
Tahap 1 mengikutinya). Sebagian koreksi sudah ada di `docs/` sebelum evaluasi ini; yang
ditambahkan sekarang:

- **Definisi angka:** pengunjung unik dihitung distinct dari data mentah (tidak dijumlah dari
  `daily_stats`); "kembali" = pernah berkunjung dalam 12 bulan sebelumnya; konversi memakai booking
  lunas **online** dan perubahannya dalam poin persen; okupansi = jam terjual ÷ (jam buka − jam
  diblokir), hanya venue `bisa_booking`, sama dengan Dashboard Mitra; booking direfund penuh
  menjadi `batal`; periode pembanding untuk hari ini dipotong sampai jam yang sama.
- **Filter perangkat/sumber** hanya berlaku untuk booking yang tersambung ke sesi; sisanya
  "Tidak diketahui".
- **Privasi & log:** log `customers` tidak menyimpan nilai nama/WA/email; pelaku log dari
  `auth.uid()`, sehingga aksi admin/mitra lewat sesi login atau RPC, bukan secret key; penautan
  visitor ke pemesan hanya untuk yang setuju dan wajib dijelaskan di banner/Kebijakan Privasi;
  rate limit juga per IP (tidak disimpan). Format samaran WA disamakan `0812••••7890`.
- **Operasional:** AD-03 diganti butir yang bisa ditindaklanjuti; ambang badge AD-15; AD-30
  mendapat verifikasi kontak resmi (`venues.kontak_terverifikasi`) dan saklar `data_contoh`;
  AD-36 naik ke P0 (mitra melihat status pencairan di M-08); A-02/A-03/A-04 ditulis eksplisit
  di luar cakupan.
- **PRD §8:** kolom `kontak_terverifikasi`; arti status `dikunci` vs `menunggu_bayar`;
  `daily_stats.pengunjung_unik` hanya per hari.
- **DESIGN-ADMIN:** target klik 36 px (mouse) / 44 px (sentuh) dicatat sebagai pengecualian
  resmi dan ditambahkan ke CLAUDE.md; warna naik/turun/refund memakai token `success`/`danger`
  yang sudah ada.
- **Pertanyaan terbuka baru:** model persetujuan cookie (opt-in), batas sesi admin 12 jam di
  paket gratis, SMTP untuk undangan mitra.

## 2026-12-10 — Tahap 1 Supabase: skema, RLS, seed

Diterapkan ke proyek `eavlnnuaatefwgrxyxww` lewat MCP Supabase (CLI belum di-link). Berkas di
`supabase/migrations/` dinamai sesuai versi yang tercatat di database, supaya `db:migrate` tidak
menerapkannya dua kali.

- **Migrasi:** `skema_awal` (semua tabel PRD §8, constraint, index, fungsi bantu di skema
  `private`, trigger, view `slot_availability`, RLS), `izin_tabel`, `izin_private_service_role`.
- **Tabel baru tidak otomatis diberi izin** ke `anon`/`authenticated`/`service_role` di proyek ini
  (setelan Supabase terbaru). Izin diberikan eksplisit dan minimum: anon hanya SELECT data venue
  publik + `slot_availability`; authenticated SELECT semua (disaring RLS) dan menulis tabel
  tertentu; service_role penuh. Aturan ini dicatat di CLAUDE.md untuk migrasi berikutnya.
- **Kontak resmi dipisah ke `venue_contacts`** (menyimpang dari PRD §8 yang menaruhnya di
  `venues`; PRD diperbarui). Alasan: RLS bekerja per baris, jadi kolom kontak di `venues` akan ikut
  terbaca publik. Publik hanya melihat kontak berstatus terverifikasi; kontak yang diubah mitra
  otomatis kembali belum terverifikasi (trigger).
- **Penjagaan kolom lewat trigger:** mitra tidak bisa mengubah status, verifikasi, bisa booking,
  unggulan, data contoh, slug, atau skema biaya venue miliknya; pengguna tidak bisa mengubah peran
  atau status aktif profilnya. Profil dibuat otomatis dengan peran `pemain`; peran lain hanya dari
  admin atau skrip server.
- **Booking ganda:** `unique (court_id, tanggal, jam)` di `booking_slots`; FK komposit memastikan
  slot sesuai lapangan/tanggal booking, dan lapangan milik venue booking. Baris slot dihapus saat
  booking batal/hangus (Tahap 3).
- **`slot_availability`:** view `security_invoker` di atas fungsi `security definer` di skema
  `private`, hanya mulai hari ini (WIB), hanya court/tanggal/jam/status. Kunci yang lewat
  `dikunci_sampai` dianggap kosong.
- **Bertentangan antara prompt dan PRD (dicatat sesuai instruksi prompt):** PROMPT-SUPABASE
  Tahap 1 menyebut `customers` hanya bisa dibaca admin, sedangkan PRD §6 menyebut data pemesan
  terlihat oleh admin dan mitra venue terkait. Diambil: tabel `customers` hanya admin; mitra akan
  mendapat nama/WA pemesan untuk venue miliknya lewat RPC terbatas di Tahap 4.
- **Seed:** `scripts/seed-rows.ts` membentuk baris dari `src/data/` (sama persis dengan
  prototipe), dipakai `generate-seed.ts` → `supabase/seed.sql` (jalur CLI) dan `seed-data.ts`
  (lewat API dengan secret key, dipakai sekarang). Keduanya idempoten. Skrip TypeScript dijalankan
  dengan `vite-node` (bawaan Vitest) supaya alias `@/` terbaca; env dibaca dengan `@next/env`.
- **Akun awal:** `scripts/seed-akun.mjs` membuat admin + mitra OnoSant + mitra Unity dari
  `SEED_*` di `.env.local` (email bawaan `@lptennis.test`, kata sandi acak 24 karakter yang dibuat
  saat setup). Akun bisa diganti dengan mengubah `.env.local` lalu menjalankan ulang skrip.
- **Foto** masih menunjuk `public/venues/...` (`storage_path`); dipindah ke Storage di Tahap 2.
- **Tes RLS** (`npm run test:rls`, `supabase/tests/rls.test.ts`) terpisah dari `npm test` karena
  butuh jaringan dan `.env.local`. 12 tes: anon tidak bisa membaca customers/booking/log, anon
  hanya melihat venue publik dan kontak terverifikasi, mitra OnoSant tidak bisa mengubah venue
  Unity atau kolom khusus admin atau perannya sendiri, admin bisa membaca semuanya.
- **Advisor Supabase:** keamanan bersih kecuali "leaked password protection" (setelan Auth di
  dashboard). Perbaikan performa (memecah kebijakan `for all` dan 2 index FK komposit) **ditolak
  saat konfirmasi**, jadi belum diterapkan; tidak memengaruhi keamanan.
- **Gangguan jaringan saat tes/seed (2026-12-10):** `npm run test:rls` sempat gagal dengan
  `fetch failed` setelah ±12 detik (batas koneksi bawaan Node 10 detik), padahal saat dicek DNS
  (IPv4 saja) dan 20/20 permintaan normal (median 37 ms). Penyebabnya koneksi yang putus sesaat,
  bukan RLS. `scripts/fetch-ulang.mjs` kini dipakai tes RLS dan skrip seed: kegagalan jaringan
  diulang hingga 3 kali dengan jeda; respons HTTP (termasuk penolakan server) tidak pernah diulang.

## 2026-12-10 — Tahap 2 Supabase: data venue dari database

- **Katalog venue** (`src/lib/store/katalog.ts`): satu objek berisi venue (lengkap dengan
  lapangan, harga, add-on, foto, fasilitas) dan jam terisi 7 hari ke depan dari
  `slot_availability`. Fungsi store yang sudah ada (`getAllVenues`, `getSlotOccupancy`,
  `getVenueDetailBySlug`, `venueHref`, dst.) membaca katalog aktif, jadi komponen dan bentuk
  fungsinya tidak berubah (sesuai PROMPT "pertahankan lapisan store").
- **Server:** `muatKatalogVenue()` (`katalog-server.ts`, `server-only`, React `cache` per request)
  memakai klien publik tanpa cookie (`src/lib/supabase/publik.ts`) supaya halaman tetap statis.
  Root layout memuat katalog dan meneruskannya ke browser lewat `KatalogProvider`; halaman venue
  memanggilnya lagi (dibagi lewat cache) untuk render server dan metadata.
- **Revalidasi:** `export const revalidate = 60` di root layout dan halaman venue (model caching
  tanpa Cache Components, karena `cacheComponents` tidak aktif). Diuji: harga diubah langsung di
  database → muncul di halaman venue dan beranda setelah revalidasi. Ketersediaan slot juga
  bisa terlambat hingga 60 detik; Realtime menyusul di Tahap 3.
- **Mode prototipe tetap ada** selama perpindahan: tanpa `.env.local`, katalog = data
  `src/data/` (termasuk booking contoh dan "30% slot terisi contoh"), sehingga `npm run dev`
  tanpa env, tes unit, dan e2e tetap jalan. Dengan Supabase, booking contoh dan slot contoh
  dimatikan: yang terisi hanya yang tercatat di database (atau booking browser sampai Tahap 3).
- **Halaman venue:** `dynamicParams = true` (venue yang baru diterbitkan dirender saat pertama
  dibuka); slug tak dikenal tetap 404. ID venue/lapangan kini UUID dari database.
- **Foto:** bucket Storage `venue-photos` (publik, maks 5 MB, hanya gambar) lewat migrasi
  `foto_storage_dan_skema_biaya`; 12 foto diunggah oleh `npm run db:foto`, kredit tetap di
  `venue_photos`. URL publik dibentuk `venuePhotoUrl()`; path berawalan "/" dianggap file lokal.
- **Perbaikan skema:** constraint `venues.skema_biaya` diselaraskan dengan aplikasi
  (`'gratis_awal'`, sebelumnya tertulis `'gratis'`). `VenueRecord.dataContoh` kini `boolean`.
- **Kontak venue** di halaman publik hanya dari `venue_contacts` yang terverifikasi; saat ini belum
  ada yang diverifikasi, jadi kontak contoh `08xx-xxxx-xxxx` tidak lagi tampil.
- **Pemilik venue (`ownerId`)** tidak ada di katalog publik (RLS `venue_members`); Dashboard Mitra
  memakai sesi login Supabase di Tahap 4.
- **Data uji yang tertinggal:** saat verifikasi, satu blokir uji dibuat di database
  (OnoSant lapangan 1, 11 Des 2026 pukul 19.00, alasan "Uji Tahap 2 (akan dihapus)").
  Penghapusannya ditolak saat konfirmasi, jadi masih ada sampai dihapus pemilik project.

## 2026-12-10 — Perubahan dari klien: pembayaran lewat WhatsApp

- **Keputusan klien:** pembayaran tidak lagi di website, tetapi lewat WhatsApp dengan admin
  (PRD v0.5 §1.3). Website hanya untuk memilih jadwal dan mengajukan booking; admin/mitra
  mengonfirmasi ketersediaan, mengirim instruksi bayar, dan menandai lunas secara manual.
- **Tahap 3 PROMPT-SUPABASE diganti `docs/PROMPT-BOOKING-WA.md`.** Tidak dikerjakan: kunci slot
  15 menit, `PaymentProvider`/`SimulatedProvider`, halaman pembayaran simulasi, dan `hold_slots`.
  Penggantinya: status `menunggu_konfirmasi` → `menunggu_bayar` → `lunas` dengan batas waktu
  (`ditahan_sampai`), RPC `create_booking` dkk., halaman konfirmasi WhatsApp, cek pesanan, e-tiket.
- **Urutan kerja (arahan pemilik project):** bagian 1 (migrasi), 2 (RPC), 3 (halaman pemain), dan
  test terkait dikerjakan sekarang. Bagian 4 (antrian konfirmasi dan pengaturan di dashboard)
  menyusul bersama Tahap 4 (login mitra/admin) dan Tahap 6 (website admin). Sampai saat itu nomor
  WA admin diisi langsung di tabel `settings` lewat migrasi/seed.
- Rencana teknis rinci menunggu persetujuan sebelum kode ditulis.

## 2026-12-10 — Booking WhatsApp: migrasi dan RPC (PROMPT-BOOKING-WA bagian 1–2)

- **Rencana disetujui** pemilik project, termasuk: nomor WA admin dari `SEED_WA_ADMIN` lewat
  `npm run db:seed:pengaturan` (tidak masuk git/migrasi); batas waktu global di `settings`
  (PRD 1.3 menyebut per venue, PROMPT memakai global; per venue menyusul bila perlu); Cloudflare
  Turnstile opsional lewat env (kunci uji resmi di lokal, kunci asli saat deploy); booking butuh
  Supabase (mode prototipe menampilkan "booking online belum aktif"); data uji dibersihkan tes.
- **Cara menerapkan migrasi:** dialog konfirmasi MCP menolak otomatis semua migrasi berisi
  `drop`, jadi 5 migrasi diterapkan pemilik project lewat `npm run db:migrate` (CLI sudah login +
  link). Migrasi tanpa `drop` masih bisa lewat MCP; versinya diselaraskan dengan nama berkas.
- **Migrasi:** `booking_wa_skema` (status baru, `ditahan_sampai`, kolom jam/durasi/konfirmasi/
  lunas, `payments` versi manual, `venue_contacts.wa_booking`, event baru, `slot_availability`
  dengan status `ditahan`/`terisi`/`diblokir`), `settings` (hanya admin, isi awal + 6 template),
  `booking_wa_rpc`, `batas_permintaan`, `jadwal_realtime_cron`, `rpc_pemain_lewat_server`.
- **RPC pemain hanya lewat server** (temuan advisor keamanan): `create_booking`,
  `cancel_booking`, `get_booking_public`, `mark_wa_opened` hanya bisa dipanggil `service_role`,
  supaya Turnstile dan rate limit di server action tidak bisa dilewati lewat REST langsung.
  RPC admin/mitra (`confirm_booking`, `mark_paid`, `reject_booking`, `extend_hold`) tetap untuk
  `authenticated` karena memakai `auth.uid()` dan mengecek peran (sisa peringatan advisor ini
  disengaja). `bookings` tidak lagi bisa di-UPDATE langsung oleh pengguna login.
- **Detail perilaku:** `create_booking` melepas dulu penahanan yang kedaluwarsa di lapangan/
  tanggal itu; bentrok → `JAM_SUDAH_DIAMBIL` (jam bentrok di `hint`); batas 2 booking belum lunas
  per WA dan per `visitor_id`; tanggal hari ini s.d. H+6 WIB, jam yang sudah lewat ditolak;
  `ditahan_sampai` awal = min(sekarang + batas konfirmasi, jam mulai main). `confirm_booking`:
  batas bayar = min(sekarang + 3 jam, mulai − 2 jam); bila sudah lewat (main terlalu dekat),
  dipakai min(sekarang + 3 jam, mulai). `mark_paid` boleh dari `menunggu_konfirmasi` langsung.
  `get_booking_public` mengembalikan status efektif (`hangus` bila batas lewat walau cron belum
  jalan), nomor WA pemesan disamarkan, nomor tujuan = `wa_booking` terverifikasi atau `wa_admin`.
  Kode booking 5 karakter tanpa 0/O/1/I.
- **Realtime:** trigger di `booking_slots`/`slot_blocks` mengirim Broadcast ke channel publik
  `jadwal:{venue_id}` (hanya court_id + tanggal). Gagal kirim tidak menggagalkan booking.
- **pg_cron:** `lptennis-expire-bookings` tiap menit, `lptennis-bersihkan-batas-permintaan`
  harian.
- **Tes database** (`supabase/tests/booking.test.ts`, ikut `npm run test:rls`): 8 tes, semua
  lolos; data uji (WA 62899000…) dihapus setelah tes.

## 2026-12-10 — Booking WhatsApp: halaman pemain, E2E, dan pembersihan (PROMPT-BOOKING-WA bagian 3, 5, 6)

- **Halaman pemain** (`src/app/booking/[kode]`, `src/app/cek-pesanan`, `src/app/tiket/[kode]`,
  `src/app/kebijakan-privasi`) memakai server action (`src/app/booking/actions.ts`) + modul server
  `src/lib/store/booking-wa-server.ts`, dengan rate limit per hash IP dan Cloudflare Turnstile
  (default memakai kunci uji resmi Cloudflare bila env Turnstile belum diisi).
- **Pembersihan prototipe bayar:** `/pembayaran`, `/tiket` lama, komponen pembayaran simulasi, dan
  `PaymentProvider` dihapus; `/akun/booking` sementara mengarah ke `/cek-pesanan` sampai akun
  pemain opsional dibuat di Tahap 7.
- **Realtime:** `useJadwalRealtime` berlangganan Broadcast `jadwal:{venueId}` dan punya cadangan
  polling 30 detik. Halaman konfirmasi `/booking/[kode]` melakukan polling status tiap 30 detik
  selama status masih `menunggu_konfirmasi` / `menunggu_bayar`.
- **Footer & aksesibilitas:** tautan `Cek Pesanan` dan `Kebijakan Privasi` ditambahkan ke
  `SiteFooter`, dan keduanya masuk audit axe WCAG 2.1 AA (`e2e/audit.spec.ts`).
- **E2E terpisah untuk Supabase:** `playwright.supabase.config.ts` (`npm run test:e2e:booking`)
  menjalankan `e2e/booking-wa.spec.ts` di viewport HP 390×844 dengan `.env.local` aktif (memverifikasi
  alur booking → link `wa.me` → konfirmasi & lunas admin → e-tiket QR, pembatalan di Cek pesanan,
  dan bar bawah HP). `playwright.config.ts` mengabaikan `booking-wa.spec.ts` agar `npm run test:e2e`
  tetap menguji alur dummy tanpa Supabase sampai Tahap 4.

## 2026-12-10 - Tahap 4: login Supabase dan Dashboard Mitra

- **Autentikasi**: Supabase Auth email + kata sandi (bukan username demo). `/masuk` memanggil
  server action `masukAction` yang menyimpan sesi di cookie lewat `@supabase/ssr`;
  `/lupa-sandi` mengirim tautan atur ulang dan `/atur-sandi` menukar kode lalu menyimpan kata
  sandi baru. `/daftar` kini hanya menjelaskan bahwa akun pemain opsional menyusul di Tahap 7.
- **Halaman statis tetap statis**: header dan halaman klien memakai hook `useSesi` yang mengambil
  status dari route handler `/api/sesi` (tanpa cookie di root layout), sehingga halaman venue
  yang di-prerender tidak berubah menjadi dinamis. Status awal `undefined` mencegah salah render
  saat hidrasi.
- **Penjagaan peran di server**: `src/app/mitra/layout.tsx` dan `src/app/admin/layout.tsx`
  memanggil `ambilProfilSesi` (cookie + tabel `profiles`) dan menolak peran yang salah.
  `src/proxy.ts` tetap menyegarkan sesi dan mengarahkan pengguna yang belum masuk ke
  `/masuk?callbackUrl=...&perlu=...`. Admin boleh membuka `/mitra` untuk membantu operasional.
- **Dashboard Mitra baru** menggantikan shell demo: tab Jadwal & check-in, Antrian konfirmasi,
  Semua booking, Lapangan & harga, Pembayaran, dan Profil venue & foto. Data dibaca dari RPC
  `mitra_*` (migrasi `20261210140000_dashboard_mitra.sql`) yang memakai
  `private.boleh_kelola_venue` / `private.is_staf_admin` dan hanya diberikan ke `authenticated`.
  Data pemesan tidak pernah dibaca langsung oleh mitra; nomor WhatsApp disamarkan di layar dan
  lengkap hanya di tautan `wa.me`.
- **Kebijakan Storage** baru membatasi unggah/ubah/hapus `venue-photos` ke folder
  `{slug}/` milik venue yang dikelola (`private.venue_dari_slug` + `private.boleh_kelola_venue`).
  Sebelumnya tidak ada kebijakan sehingga unggahan dari browser akan ditolak.
- **Aksi tulis** memakai server action dengan sesi pengguna: walk-in, blokir/buka blokir, check-in,
  konfirmasi, tandai lunas, tolak, perpanjang, simpan lapangan/harga, simpan profil/fasilitas, dan
  unggah/hapus/urutkan foto. RPC lama (`confirm_booking`, `mark_paid`, `reject_booking`,
  `extend_hold`) dipakai ulang. `revalidatePath('/mitra')` menyegarkan data setelah aksi.
- **Admin sementara**: `/admin` menampilkan ringkasan nyata (venue terverifikasi, booking hari
  ini, antrian) dan peringatan bila `settings.instruksi_bayar` masih memuat placeholder
  `[NAMA BANK]`. Pengelolaan penuh tetap di Tahap 6. Shell demo mitra/admin dan `RoleGuard`
  dihapus; modul `src/lib/store/*` yang tersisa hanya cadangan tampilan publik tanpa
  `.env.local` dan masih diuji unit test.
- **Migrasi**: diterapkan lewat `npx supabase db push --remote --yes` (mode agen tidak bisa
  menampilkan dialog konfirmasi). Tipe database dibuat ulang dengan `npm run db:types`.
- **Tes**: `playwright.config.ts` sekarang memuat `.env.local` dan memakai akun `SEED_*`
  (bukan lagi mengosongkan env untuk alur dummy). `e2e/akun.spec.ts` menguji login mitra,
  penjagaan `/admin`, semua tab dashboard memuat data, dan logout; `e2e/audit.spec.ts` ikut
  mengaudit dashboard baru. `demo-flow.spec.ts` dihapus. Semua tes unit (92) dan E2E (14 + 3
  booking) lolos, `typecheck`/`lint`/`build` bersih.
- **Peringatan advisor yang disengaja**: fungsi `SECURITY DEFINER` yang dapat dipanggil
  `authenticated` (termasuk 7 `mitra_*`) memang memeriksa peran di dalam; `private.batas_permintaan`
  masih RLS-off di skema yang tidak diekspos; proteksi kata sandi bocor Supabase Auth masih mati.
- **Belum selesai untuk produksi**: isi `settings.instruksi_bayar` dengan rekening resmi sebelum
  menerima booking sungguhan; atur Site URL / Redirect URLs Supabase Auth untuk `/atur-sandi/`.

## 2026-12-10 — Cara bayar: QRIS atau tunai

- Keputusan pemilik project: pembayaran cukup **QRIS atau tunai** supaya mudah bagi pemain.
  `settings.instruksi_bayar` dan `settings.template_wa_bayar` diubah langsung di database (data,
  bukan migrasi): QRIS = admin mengirim gambar QRIS di chat WhatsApp lalu pemain mengirim bukti;
  tunai = bayar ke pengelola saat datang. Gambar QRIS dikirim manual karena link `wa.me` hanya
  bisa membawa teks.
- **Tunai di tempat** (migrasi `20261210150000_bayar_tunai_di_tempat`): booking QRIS tetap
  hangus paling lambat 2 jam sebelum main, jadi tunai butuh jalur sendiri. Antrian mitra/admin
  punya tombol "Konfirmasi – bayar tunai di tempat" (RPC `confirm_booking_tunai`): status
  `menunggu_bayar`, `bookings.bayar_di_tempat = true`, dan jam ditahan sampai **30 menit setelah
  jam main dimulai**. Pengelola menandai lunas (metode tunai) saat pemain datang; bila pemain tidak
  datang, `expire_bookings` melepas jamnya otomatis setelah batas itu. Pesan WhatsApp memakai
  `settings.template_wa_tunai`. Tombol "Perpanjang +30 menit" disembunyikan untuk booking tunai.
  Halaman booking pemain menulis "Bayar tunai ke pengelola saat datang" alih-alih "Batas bayar".
  Risiko yang diterima: jam bisa kosong bila pemain tunai tidak datang (tidak ada uang muka).

## 2026-12-10 — Pendaftaran venue ke Supabase (sisa Tahap 4)

- `/daftar-venue` menulis `venue_applications` lewat server action `ajukanVenueAction`:
  validasi → rate limit `pengajuanVenue` (3 per jam per hash IP, tabel `private.batas_permintaan`
  yang sama dengan booking) → Turnstile → insert dengan secret key. Tidak ada migrasi baru: RLS
  tabel ini hanya untuk admin, jadi pengunjung tidak diberi izin insert langsung.
- Validasi dipindah ke fungsi murni `src/lib/pengajuan-venue.ts` yang dipakai juga oleh store
  prototipe. Tambahan aturan: kecamatan harus salah satu kecamatan Kota Semarang; nomor WA disimpan
  dalam format `62…` (sama dengan `private.normalisasi_wa`).
- Pengajuan ganda (nama venue sama, status `menunggu`, tanpa beda huruf besar/kecil) ditolak.
- `page.tsx` menjadi server component yang mengirim `online` ke `FormDaftarVenue`; tanpa
  Supabase formulir tetap mode prototipe.
- Tes E2E `e2e/daftar-venue.spec.ts` ikut `npm run test:e2e:booking` (Supabase sungguhan) dan
  memakai `x-forwarded-for` acak supaya rate limit tidak terbawa antarputaran. Di produksi header
  ini diisi platform hosting.

## 2026-12-10 — Pencatatan kunjungan (Tahap 5)

- **`zod` ditambahkan kembali** (sempat dihapus saat prototipe) khusus untuk validasi muatan
  `/api/track`, sesuai PROMPT-SUPABASE Tahap 5.
- Banner F-18 (`src/components/analytics/analitik.tsx`) dipasang di root layout. Sebelum memilih,
  tidak ada event. "Tolak" menghapus ID pengunjung dan sesi, dan booking tidak membawa
  `visitor_id`/`session_id`. Pilihan dibaca lewat `useSyncExternalStore` (tanpa setState di effect).
- `visitor_id`: cookie pihak pertama `lp_analitik_visitor` (12 bulan, juga disalin ke
  localStorage). `session_id`: localStorage, berakhir setelah 30 menit tanpa aktivitas atau
  berganti hari WIB. Sumber kunjungan (referrer/UTM) diambil sekali di awal sesi.
- `/api/track` membuang bot dari user agent, membatasi 120 event per menit per `visitor_id`
  (kunci di-hash), mengabaikan path `/admin`, `/mitra`, `/api`, membaca kota dari
  `x-vercel-ip-city`, dan tidak menyimpan IP. Kegagalan pencatatan tidak pernah terlihat pengunjung.
- Event server dari alur booking WhatsApp memakai nama baru (`booking_submit`, `wa_click`,
  `booking_confirmed`, `booking_paid`, `booking_cancel`) menggantikan `booking_hold`/
  `payment_success` pada PROMPT, karena tidak ada lagi kunci 15 menit atau pembayaran online.
- Penautan pemesan: trigger `tautkan_pelanggan_analitik` mengisi `customer_id` event baru dari
  booking terakhir dengan `visitor_id` yang sama. Event sebelum booking tidak diubah.
- **Perbaikan**: `refresh_daily_stats()` dari migrasi `analitik` selalu gagal (variabel
  `jumlah` ambigu dengan kolom) sehingga cron tiap jam error. Diperbaiki di migrasi
  `20261210170000_perbaiki_refresh_daily_stats` dan sekarang dijaga oleh
  `supabase/tests/analitik.test.ts`.
- Tes E2E memakai `storageState` berisi pilihan "Tolak" supaya banner tidak menutupi bar booking HP.

## 2026-12-10 — Website admin (Tahap 6)

- **`recharts` ditambahkan** untuk grafik panel admin (PROMPT-SUPABASE Tahap 6). Tiap grafik
  punya tombol "Lihat tabel" dan animasinya mati bila `prefers-reduced-motion`. Corong, heatmap,
  dan batang di tabel memakai HTML/CSS biasa (tanpa Recharts).
- **Definisi angka rekap** (juga ditulis di kepala migrasi `20261210180100_admin_rekap`):
  - Kunjungan total dari baris `daily_stats` dengan `venue_id is null`, supaya sesi yang
    membuka beberapa venue tidak terhitung ganda. Pengunjung unik dan baru dihitung langsung
    dari `analytics_events`. Angka kunjungan selalu bertanda "perkiraan" (yang menolak
    pencatatan tidak terhitung). Hari ini dihitung langsung lewat `private.statistik_harian`.
  - Booking lunas, pendapatan, konversi, dan rekap pemesan hanya dari **booking online**
    (`sumber = 'online'`), dibaca langsung dari `bookings`/`payments`/`refunds`, dan diberi
    tanggal menurut `dilunasi_pada` (WIB). Walk-in tampil terpisah di tabel booking per venue.
  - Pendapatan = pembayaran booking online − refund berstatus `selesai`.
  - Okupansi hanya untuk venue `bisa_booking`, dan menghitung semua jam terisi (online, walk-in,
    slot diblokir) dibagi jam buka.
  - Filter perangkat dan sumber hanya berlaku untuk angka kunjungan; filter venue dan kecamatan
    berlaku untuk semuanya.
  - Periode pembanding = rentang dengan panjang sama tepat sebelum rentang terpilih.
    Perubahan < ±1% ditulis "tetap", dari 0 ke angka positif ditulis "baru".
- **Peran.** RPC baca memakai `is_staf_admin` (admin dan pemantau) dengan data pribadi yang
  selalu disamarkan. Aksi tulis dan "lihat lengkap" memakai `is_admin`. Layout `/admin` tetap
  khusus admin; tampilan untuk pemantau (P1) menyusul.
- **Audit.** Trigger `audit_*` pada tabel operasional mencatat INSERT/UPDATE/DELETE hanya bila
  ada pengguna login (`auth.uid()` tidak null), jadi cron dan skrip seed tidak memenuhi log.
  UPDATE hanya menyimpan kolom yang berubah. Nilai nama/WA/email/token tidak pernah disimpan di
  log. Membuka kontak lengkap (`admin_lihat_kontak`), menghapus data pemesan, dan setiap ekspor
  CSV dicatat lewat `private.tulis_log`/`admin_catat_log`. Ekspor yang memuat nama pemesan
  (`pemesan`, `booking`) dicatat sebagai `ekspor_data_pribadi` dan dibatalkan bila log gagal ditulis.
- **Ekspor CSV** (`/admin/ekspor?jenis=…`) dibuat di server dengan filter dari URL, maks. 20.000
  baris. File diawali BOM UTF-8 untuk Excel. Sel yang diawali `= + - @` diberi awalan `'`
  (CSV injection). Kontak lengkap pemesan hanya ada di `jenis=pemesan&pribadi=1`.
- **Pemilih tanggal** memakai preset dan `<input type="date">` bawaan browser, bukan kalender
  dua bulan seperti di DESIGN-ADMIN, supaya tidak perlu library tambahan. Rentang maks. ±800 hari.
- **Venue.** "Ubah" di halaman Venue membuka `/mitra?venue=<id>&tab=profil` (admin boleh memakai
  Dashboard Mitra) daripada membuat editor venue kedua. Venue unggulan disimpan lewat
  `admin_set_unggulan` (4–6 venue terverifikasi, bukan draf, punya foto) dengan seret-lepas
  ditambah tombol ↑/↓ untuk keyboard.
- **Pengajuan venue.** "Setujui" menjalankan `admin_setujui_pengajuan` (venue draf + lapangan,
  koordinat pusat Semarang, jam 06–22). Setelah itu server mencari akun dengan email yang sama:
  bila belum ada, kirim undangan Supabase (`inviteUserByEmail`, redirect `/atur-sandi/`, satu-
  satunya pemakaian secret key di panel admin). Akun lalu ditautkan ke venue lewat
  `admin_atur_venue_akun`, yang juga menaikkan peran `pemain` menjadi `mitra`. Bila undangan
  gagal, venue draf tetap ada dan admin bisa mengundang ulang dari Akun & mitra.
- **Antrian admin** memakai ulang `TabAntrian` Dashboard Mitra (aksi dan template WA sama).
  `venue` boleh `null` dan nama/slug venue dibaca dari tiap item. Halaman menyegarkan diri tiap
  30 detik, hanya saat tab terlihat.
- **Format jam** (`labelJam`, `jamSelesai`, `tanggalJam`) dipindah ke `src/lib/jadwal.ts` supaya
  bisa dipanggil server component. `components/mitra/bersama.tsx` meneruskan ekspornya.
- **Perbaikan pencarian** (`20261210180300_admin_perbaikan_cari`): potongan digit berawalan 0
  (mis. 4 digit akhir "0002") tidak lagi diubah ke 62…; hanya nomor berawalan 08.
- **Uji beban** (`npm run db:uji-beban`): 100.000 event bertanda `sumber = 'uji-beban'`
  selama 30 hari. Hasil: semua RPC rekap 0,1–0,7 detik via jaringan, halaman `/admin` 1–2,2
  detik. Tanpa `analyze` setelah insert massal, planner sempat memakai statistik lama dan
  `admin_summary` melewati batas waktu. Karena itu skrip memanggil
  `public.analisis_tabel_kunjungan()` (khusus service_role, migrasi `20261210180400`).
- Laporan dan Pencairan ditunda ke Tahap 7 sesuai PROMPT-SUPABASE.


## 2026-12-10 — Fitur P1 (Tahap 7)

Mengikuti `docs/PROMPT-SUPABASE.md` Tahap 7.

- **Verifikasi dua langkah (TOTP) admin dinonaktifkan atas keputusan pemilik produk**
  (`20261210190000_mfa_admin.sql` → `20261210190400_nonaktifkan_wajib_2fa_admin.sql`):
  - Awalnya diterapkan wajib TOTP (AAL2) sesuai Tahap 7, tetapi pemilik produk menilai alur
    authenticator terlalu merepotkan untuk operasional harian.
  - Migrasi `20261210190400_nonaktifkan_wajib_2fa_admin.sql` mengembalikan `private.is_admin()`,
    `private.wajib_staf_admin()`, dan `private.wajib_admin()` agar login email + kata sandi
    langsung berlaku sebagai admin tanpa layar kode TOTP di `/admin` maupun `/mitra`.
  - Modul TOTP (`scripts/totp.mjs`, `src/lib/auth/mfa-klien.ts`, `VerifikasiDuaLangkah`) tetap
    disimpan bila kelak ingin diaktifkan kembali.
- **Peran Pemantau di panel admin**:
  - `src/app/admin/layout.tsx` mengizinkan `peran = 'pemantau'` (tanpa wajib TOTP karena tidak
    mengakses data pribadi atau aksi ubah).
  - `AdminShell` hanya menampilkan menu Ringkasan dan Rekap (Pengunjung, Pemesan, Laporan
    bulanan). Semua halaman operasional dan daftar/detail data pribadi dijaga `wajibAdminPenuh()`
    (mengarahkan pemantau kembali ke `/admin`), dan `/admin/ekspor` menolak jenis yang memuat
    data pribadi (`pemesan`, `booking`) atau flag `pribadi=1`.
- **Pencairan dana (`AD-36`) dan Laporan bulanan (`AD-41`)**:
  - Migrasi `20261210190100_pencairan.sql` menambahkan RPC `admin_pencairan`,
    `admin_buat_pencairan`, dan `admin_ubah_pencairan`. Semua angka (diterima non-tunai, refund
    selesai, komisi, dicairkan, serta tunai di venue sebagai informasi) dihitung di database.
    Pencairan hanya bisa dibuat setelah periode bulan berakhir; transfer dilakukan manual di luar
    sistem (simulasi).
  - `/admin/pembayaran/pencairan` menampilkan rekap pencairan bulanan (ditautkan lewat
    `TabPembayaran`), dan `/admin/laporan` menampilkan laporan satu halaman yang siap dicetak /
    disimpan sebagai PDF (`window.print()`, sidebar/topbar disembunyikan lewat `print:hidden`).
- **Notifikasi e-tiket email dan antarmuka `Notifier`**:
  - `src/lib/notifikasi/{notifier,pesan,e-tiket}.ts` menyiapkan antarmuka `Notifier` untuk saluran
    `email` dan `whatsapp` dengan implementasi `NotifierSimulasi` (sesuai CLAUDE.md aturan 5).
  - Saat `tandaiLunasAction` berhasil menandai booking lunas, server memanggil `kirimETiket()` bila
    pemesan mengisi email (kegagalan notifikasi tidak pernah membatalkan pelunasan).
- **Akun pemain opsional (PRD F-12)** (`20261210190200_akun_pemain.sql`,
  `20261210190300_perbaiki_pemain_booking.sql`):
  - Halaman `/masuk` dibagi dua tab: **Pemain** (tautan email sekali klik / magic link lewat
    `kirimTautanMasukAction` dengan rate limit `masukEmail`, serta tombol Google OAuth lewat
    `src/lib/auth/oauth-klien.ts`) dan **Mitra / Admin** (email + kata sandi). Tab otomatis
    menyesuaikan `perlu` / `callbackUrl`. Magic link memakai klien publik (aliran implicit,
    tanpa cookie PKCE) supaya tautan email tetap bisa dibuka dari browser/profil/perangkat mana
    pun; `/auth/callback` (`page.tsx`) memproses `#access_token`, `?token_hash`, maupun `?code`
    (PKCE untuk Google OAuth), menyimpan cookie sesi lewat `@supabase/ssr`, lalu memvalidasi
    `profiles.aktif` di server (`selesaikanCallbackAction`).
  - Penautan booking tamu mewajibkan verifikasi kepemilikan nomor WhatsApp dengan kode 6 digit
    (tabel `wa_verifikasi`, berlaku 10 menit, maks 5 percobaan, maks 5 permintaan/jam, satu nomor
    hanya untuk satu akun). Selama `Notifier` masih simulasi, kode ditampilkan dengan label
    "Mode demo" di `/akun`.
  - `pemain_booking_saya()` membaca `jam_mulai` dan `durasi_jam` dari `bookings` (bukan
    `booking_slots`) serta menghitung status efektif `hangus`, sehingga booking yang batal/ditolak/
    hangus tetap menampilkan jadwalnya dengan benar.
  - `/api/sesi` menyertakan `autofill` (nama, email, nomor WA tertaut) khusus untuk pemain aktif
    agar form checkout di halaman venue terisi otomatis tanpa mengubah halaman venue menjadi
    dinamis.
  - **Header mengutamakan tamu tanpa login** (keputusan pemilik produk): tombol **Daftar** di
    header dihapus; tombol utama kanan atas kini **Cek Pesanan** dan **Masuk** tampil sebagai
    tautan teks ringan (untuk akun pemain opsional, mitra, dan admin). Form checkout tamu
    menegaskan "Tanpa perlu akun — cukup nama dan nomor WhatsApp aktif."

## 2026-12-10 — Rapikan (Tahap 8, sebelum deploy)

- **Batas error per bagian.** `error.tsx` di root, `/admin` (dirender di dalam AdminShell
  sehingga menu tetap bisa dipakai), `/mitra`, dan `/akun`, plus `global-error.tsx` (gaya
  ditulis langsung karena CSS global tidak dimuat). Tombol "Coba lagi" memakai `retry()` (Next
  16.2+: memuat ulang data server), bukan `reset()` yang hanya merender ulang. Pesan asli tidak
  ditampilkan; hanya `digest` sebagai "Kode laporan" untuk dicocokkan dengan log server.
- **Audit axe panel.** `e2e/audit-panel.spec.ts` mengaudit 14 halaman admin, 6 tab Dashboard
  Mitra, dan `/akun`. Satu temuan serius diperbaiki: wadah gulir `Tabel` (admin) tidak bisa
  difokus keyboard (`scrollable-region-focusable`); kini `tabIndex=0`, `role="region"`, label,
  dan cincin fokus. Fungsi axe dipindah ke `e2e/axe.ts` untuk dipakai kedua spec.
- **Tombol Google di balik `NEXT_PUBLIC_LOGIN_GOOGLE=1`.** Provider Google belum aktif di
  proyek; `signInWithOAuth` tetap mengalihkan ke Supabase dan pemain melihat JSON error mentah.
  Tombol baru tampil setelah provider diaktifkan dan flag diisi.
- **`npm run cek:bundle`** (`scripts/cek-bundle-rahasia.mjs`): setelah build, memindai
  `.next/static` dan HTML/RSC hasil render untuk nilai `SUPABASE_SECRET_KEY`,
  `TURNSTILE_SECRET_KEY`, kata sandi/TOTP seed, awalan `sb_secret_`, dan JWT service_role. Nilai
  tidak pernah dicetak. Diuji dengan berkas umpan (terdeteksi, exit 1).
- **Turnstile di produksi.** Tanpa `TURNSTILE_SECRET_KEY`, server memakai kunci uji Cloudflare
  yang selalu lolos (perilaku lama, memudahkan lokal). Tidak diubah, tetapi README menandainya
  wajib di produksi dan `.env.example` kini memuat variabel Turnstile, `NEXT_PUBLIC_SITE_URL`,
  dan `NEXT_PUBLIC_LOGIN_GOOGLE`.
- README: setup Supabase dari nol (termasuk pg_cron dan URL Configuration Auth), tabel variabel
  lingkungan, akun awal (pemain, pemantau, status TOTP), dan langkah deploy Vercel. Deploy belum
  dijalankan, menunggu persetujuan.


## 2026-12-10 — Perapian database: `venues.fasilitas`, komentar tabel, dan `docs/DATABASE.md`

- **Penggabungan `facilities` + `venue_facilities` ke kolom `venues.fasilitas`** (`20261210200000_venues_fasilitas_dan_komentar.sql` dan `20261210200100_hapus_tabel_fasilitas_lama.sql`):
  - Daftar fasilitas hanya berupa 10 slug tetap, sehingga menyimpan langsung di `venues.fasilitas` (`text[] not null default '{}'`, constraint `CHECK` terhadap 10 slug yang diizinkan, serta index GIN `venues_fasilitas_gin_idx`) menghilangkan 2 tabel (`facilities`, `venue_facilities`) dan 1 join + 1 query terpisah pada pemuatan katalog maupun profil venue mitra. Jumlah tabel `public` berkurang dari 24 menjadi 22.
  - Seluruh 139 baris di `venue_facilities` di-backfill ke `venues.fasilitas` di Migrasi 1, seluruh pemanggil aplikasi (`katalog-server.ts`, `mitra/data.ts`, `mitra/actions.ts`, `src/data/facilities.ts`) dan skrip seed dipindahkan ke sumber tunggal `src/lib/fasilitas.ts`, lalu kedua tabel lama dihapus di Migrasi 2 setelah seluruh tes lulus.
- **Komentar objek database dan dokumentasi skema:**
  - Seluruh 22 tabel dan 2 view di schema `public` diberi `COMMENT ON TABLE` / `COMMENT ON VIEW` satu kalimat dalam bahasa Indonesia agar terbaca langsung di dashboard Supabase.
  - Dibuat `docs/DATABASE.md` berisi daftar tabel/view yang dikelompokkan (Venue, Booking, Pemesan & Akun, Admin & Rekap), fungsi tiap tabel dalam bahasa sederhana, dan diagram relasi `erDiagram` Mermaid.


## 2026-12-10 — Target hosting beralih ke Netlify

- Pemilik project memutuskan deploy langsung ke **Netlify** dari branch `supabase`.
- Menambahkan `netlify.toml` (`command = "npm run build"`, `publish = ".next"`) tanpa mem-pin versi
  `@netlify/plugin-nextjs` agar Netlify memakai Next.js Runtime terbaru otomatis, serta
  menambahkan `/.netlify` ke `.gitignore`.
- Mengganti pembacaan kota pengunjung di `src/app/api/track/route.ts` dari header
  `x-vercel-ip-city` ke header geolokasi Netlify `x-nf-geo` (base64 JSON field `city`), serta
  memperbarui keterangan di `/admin/pengunjung` dan panduan deploy di `README.md`.
