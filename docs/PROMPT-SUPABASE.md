# Prompt: ubah LP Tennis jadi website dinamis dengan Supabase

**Sebelum mulai, siapkan:**
1. Taruh `PRD.md` (v0.4), `PRD-ADMIN.md`, `DESIGN.md`, dan `DESIGN-ADMIN.md` di folder `docs/` (timpa yang lama).
2. Buat proyek di supabase.com (region Singapore). Dari **Project Settings → API**, catat:
   - Project URL
   - publishable/anon key
   - secret/service_role key
3. Salin teks di bawah garis ke Claude Code.

---

Ubah LP Tennis dari prototipe data dummy (branch `prototype-dummy`) menjadi **website dinamis dengan Supabase**. Acuan utama:
- `docs/PRD.md` v0.4, terutama 1.1, 1.2, 6, 8, dan 9
- `docs/PRD-ADMIN.md`
- `docs/DESIGN.md`
- `docs/DESIGN-ADMIN.md`

Kalau ada yang bertentangan antara prompt ini dan dokumen, ikuti dokumen dan sebutkan bagian yang bertentangan.

## Aturan umum

- Buat branch baru `supabase` dari `prototype-dummy`. Jangan menghapus branch lama.
- Kerjakan per tahap. Di akhir setiap tahap:
  - jalankan typecheck, lint, test, dan build
  - tulis ringkasan dan cara mencobanya
  - **berhenti dan tunggu konfirmasi saya**
- Catat setiap keputusan teknis di `docs/DECISIONS.md`.
- Baca dokumentasi Next.js di `node_modules/next/dist/docs/` sebelum memakai API Next.js yang belum pasti (lihat AGENTS.md).
- **Keamanan:**
  - RLS aktif di semua tabel sejak migrasi pertama
  - kunci secret/service_role hanya dipakai di server (route handler, server action, Server Component), tidak pernah diimpor di file `"use client"` atau diberi awalan `NEXT_PUBLIC_`
  - `.env.local` tidak di-commit. Sediakan `.env.example`
- **Pertahankan lapisan `src/lib/store/`.** Ganti isinya dengan Supabase, tetapi jaga bentuk fungsi yang dipakai komponen sebisa mungkin, supaya tampilan tidak perlu dirombak.
- Semua angka uang dihitung di database/server, tidak dari browser.
- Zona waktu WIB untuk aturan jam. Timestamp disimpan dalam UTC.

## Tahap 0: Fondasi

- Pasang `@supabase/supabase-js` dan `@supabase/ssr`. Buat klien:
  - `src/lib/supabase/server.ts` (Server Components / route handler, dengan cookie)
  - `src/lib/supabase/client.ts` (browser)
  - `src/lib/supabase/admin.ts` (secret key, khusus server, ditandai `import "server-only"`)
- Hapus `output: 'export'` dari `next.config.ts`, karena sekarang memakai server, middleware, dan route handler. Sesuaikan halaman yang selama ini dibuat statis.
- `.env.example` berisi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, dan `SUPABASE_SECRET_KEY`. Jelaskan di README cara mengisinya dari dashboard Supabase.
- Siapkan Supabase CLI: folder `supabase/` dengan `migrations/` dan `seed.sql`. Tambahkan script npm:
  - `db:migrate`
  - `db:seed`
  - `db:types` (generate tipe TypeScript ke `src/lib/supabase/database.types.ts`)
- Middleware / proxy (`src/proxy.ts` di Next.js 16) untuk menyegarkan sesi Supabase dan melindungi `/mitra` dan `/admin` (termasuk batas tidak aktif 12 jam untuk sesi admin di Tahap 4/6).
- **Selesai jika:** aplikasi jalan dengan `.env.local` terisi, dan halaman `/admin` mengarahkan ke `/masuk` kalau belum login.

## Tahap 1: Skema database, RLS, dan seed

- Migrasi untuk semua tabel di PRD bagian 8, lengkap dengan:
  - **unique (court_id, tanggal, jam) di `booking_slots`**
  - unique parsial `customers.no_wa` (`WHERE no_wa IS NOT NULL`, supaya data pribadi pemesan bisa dikosongkan menjadi `NULL` pada fitur AD-25)
  - unique `bookings.kode`
  - kolom pendukung admin & analitik sejak awal (`profiles.aktif`, `profiles.peran` mencakup `pemantau`, `customers.dihapus_pada`, `venue_applications.status` memakai `menunggu / disetujui / ditolak` + `venue_id`, `bookings.visitor_id` & `session_id`, `refunds.status`, `analytics_events.sumber` & `properti`)
  - index untuk kolom yang sering difilter (tanggal, venue_id, status, terjadi_pada)
- View `customer_stats` (jumlah booking, total belanja, booking pertama/terakhir per customer) untuk keperluan halaman Pemesan.
- Tabel `profiles` terisi otomatis lewat trigger saat user baru dibuat di `auth.users`.
- **Kebijakan RLS:**
  - **Publik (anon):** baca `venues` yang terverifikasi/tayang beserta `courts`, `price_rules`, `addons`, `venue_photos`, dan `facilities`. Baca ketersediaan slot lewat view `slot_availability` yang hanya berisi court_id, tanggal, jam, status (tanpa data pemesan).
  - **Mitra:** baca/ubah venue, lapangan, harga, foto, `slot_blocks`, dan booking hanya untuk venue di `venue_members` miliknya.
  - **Admin:** semua.
  - `customers`, `analytics_events`, dan `admin_audit_log` hanya bisa dibaca admin. Penulisan lewat RPC atau server.
- **Seed:** script yang mengubah data di `src/data/` (19 venue, lapangan, harga, fasilitas, add-on, foto) menjadi `supabase/seed.sql`. Buat juga akun:
  - 1 admin
  - 2 mitra (OnoSant, Unity) dengan email dan kata sandi dari `.env.local`, bukan ditulis di kode
- **Selesai jika:**
  - `db:migrate` + `db:seed` berjalan di proyek Supabase baru
  - ada test RLS: anon tidak bisa membaca `customers`, dan mitra OnoSant tidak bisa mengubah venue Unity

## Tahap 2: Data venue dari Supabase

- Ganti `src/lib/store/` (venues, pricing, ketersediaan) memakai query Supabase:
  - beranda, daftar venue, filter, halaman venue, hero unggulan
  - foto dari Supabase Storage bucket `venue-photos` (baca publik). Pindahkan foto di `public/venues/` ke bucket lewat script, dengan kredit tetap disimpan
- Halaman venue dirender di server (dengan revalidasi). Ketersediaan slot diambil dari `slot_availability`.
- Hapus banner "prototipe" dan data contoh yang tidak lagi dipakai. Venue yang `data_contoh = true` tetap menampilkan label "Data contoh".
- **Selesai jika:** semua halaman publik tampil sama seperti sebelumnya, tapi datanya dari Supabase. Mengubah harga langsung di Supabase Studio terlihat di website.

## Tahap 3: Booking dinamis tanpa login (checkout tamu)

Ikuti PRD 1.2.

- **RPC `hold_slots`:**
  - satu transaksi
  - cek jam buka, slot_blocks, dan slot yang sudah terisi (kunci yang sudah lewat dianggap kosong)
  - normalkan nomor WA ke format `62…`, buat atau temukan `customers`
  - hitung total di database dari `price_rules` dan `addons`
  - insert `bookings` (status `dikunci`, `dikunci_sampai = now() + 15 menit`) dan `booking_slots`
  - terima `visitor_id` dan `session_id` opsional dari browser (hanya bila pengunjung setuju pencatatan) lalu simpan di `bookings` supaya event server tersambung ke corong (`AD-16`) dan jalur kunjungan (`AD-24`)
  - kembalikan `kode` dan `akses_token`
  - kalau bentrok dengan constraint unik, kembalikan error "Jam sudah diambil orang lain" dan daftar jam yang bentrok
- **Batasan:** maksimal 2 booking berstatus `dikunci` per nomor WA. Cloudflare Turnstile di checkout, diverifikasi di server. Rate limit di route handler checkout.
- **Persetujuan data:** checkbox wajib, `customers.persetujuan_pada` diisi. Buat halaman Kebijakan Privasi (PRD F-19).
- **Pembayaran:** tetap simulasi, tetapi lewat server. Route handler memanggil `confirm_payment(kode)` dengan secret key. Siapkan antarmuka `PaymentProvider` (`createPayment`, `handleWebhook`) dengan implementasi `SimulatedProvider`.
- **E-tiket:** `/tiket/[kode]?t=[akses_token]`. Tanpa token yang cocok → 404.
- **Cek pesanan** (PRD F-17): halaman `/cek-pesanan` dengan form kode booking + nomor WA, lalu bisa lihat tiket, ganti jadwal, atau batal (RPC dengan aturan 24 jam). Pakai rate limit.
- **`release_expired_holds()`:** dijalankan tiap menit dengan `pg_cron`. Status jadi `hangus` dan slot dilepas.
- **Realtime:** halaman venue berlangganan perubahan slot untuk venue + tanggal yang dibuka. Kalau jam yang sedang dipilih diambil orang lain, tampilkan pesan dan hapus dari pilihan.
- **Hapus login pemain dummy.** Akun pemain opsional dikerjakan di tahap 7.
- **Test:**
  - Vitest untuk normalisasi nomor WA dan perhitungan total
  - test database untuk dua `hold_slots` bersamaan di jam yang sama (hanya satu yang berhasil)
  - Playwright untuk alur tamu: pilih jam → isi data → bayar simulasi → tiket → cek pesanan → batal
- **Selesai jika:** dua browser yang memesan jam sama bersamaan hanya meloloskan satu booking, dan kunci yang lewat 15 menit melepas slot.

## Tahap 4: Login mitra & admin, Dashboard Mitra

- **Login `/masuk`:** email + kata sandi (Supabase Auth). Ganti login username dummy. Lupa kata sandi lewat email reset Supabase.
- **Dashboard Mitra:** semua fitur PRD 4.2 memakai Supabase:
  - papan jadwal, walk-in (lewat RPC yang sama dengan booking, sumber `walk_in`), blokir slot
  - check-in dengan kode atau isi QR
  - lapangan & harga, profil venue
  - unggah foto ke Storage (hanya ke folder venue miliknya, dikompres di browser sebelum diunggah)
  - transaksi
- Perubahan dari mitra langsung terlihat di halaman publik (revalidasi + Realtime).
- **Pendaftaran venue (`/daftar-venue`):** menulis `venue_applications` lewat server action dengan Turnstile dan rate limit.

## Tahap 5: Pencatatan kunjungan

Ikuti PRD-ADMIN bagian 5.

- **Komponen `Analytics` di layout publik:**
  - membuat `visitor_id` (cookie pihak pertama, 12 bulan) dan `session_id` (30 menit tanpa aktivitas)
  - mengirim `page_view` saat navigasi
  - fungsi `track(event, data)` untuk event lain (search, filter_apply, venue_view, slot_select, checkout_start)
- **Banner pemberitahuan pencatatan** (PRD F-18) dengan tombol Setuju dan Tolak. Pilihan disimpan, dan "Tolak" berarti tidak ada event dari browser.
- **Route handler `/api/track`:**
  - validasi Zod
  - buang bot
  - rate limit
  - baca perangkat/browser dari user agent dan kota dari header lokasi Vercel
  - normalkan referrer jadi sumber
  - tulis ke `analytics_events` dengan secret key
  - **Jangan menyimpan IP.**
- Event `booking_hold`, `payment_success`, dan `booking_cancel` dicatat dari server/RPC (menautkan `visitor_id`/`session_id` dari `bookings` bila ada, dan tetap dicatat dengan `NULL` bila pengunjung menolak pencatatan; `customer_id` ditautkan ke sesi `visitor_id` tersebut).
- **`pg_cron`:**
  - `refresh_daily_stats()` tiap jam
  - hapus event > 13 bulan tiap hari
- **Selesai jika:** membuka beberapa halaman dari dua browser menghasilkan 2 pengunjung unik di `analytics_events`, dan memilih "Tolak" menghentikan pencatatan.

## Tahap 6: Website admin

Bangun `/admin` sesuai PRD-ADMIN.md dan DESIGN-ADMIN.md, dengan layout sendiri (sidebar navy, topbar dengan rentang tanggal).

- **RPC admin** (`admin_summary`, `admin_visitor_breakdown`, `admin_funnel`, `admin_heatmap(dari, sampai, jenis, filter)`) dan view `customer_stats` sesuai PRD-ADMIN bagian 9. Setiap RPC mengecek peran (`profiles.peran` + `profiles.aktif = true`) di dalam fungsi dan mengembalikan periode saat ini serta periode pembanding sebelumnya.
- **Halaman, sesuai urutan prioritas P0** (menu `Laporan` dan `Pencairan dana` ditunda ke Tahap 7):
  1. Ringkasan
  2. Rekap pengunjung
  3. Rekap pemesan
  4. Daftar & detail pemesan (WA disamarkan, lihat penuh tercatat di log, hapus data pribadi)
  5. Venue + venue unggulan (seret-lepas)
  6. Pengajuan venue (setujui → buat venue draf + undang mitra lewat email Supabase)
  7. Booking
  8. Pembayaran & refund
  9. Akun & mitra
  10. Log aktivitas
- **Grafik:** pakai Recharts, dengan palet dan aturan di DESIGN-ADMIN bagian 4–5. Setiap grafik punya "Lihat tabel".
- **Filter:** rentang tanggal dan filter global tersimpan di URL. Perbandingan dengan periode sebelumnya.
- **Ekspor CSV:** dibuat di server, sesuai filter. Ekspor data pribadi tercatat di log.
- **Log aktivitas:** trigger audit log di tabel penting (`venues`, `venue_applications`, `bookings`, `refunds`, `payouts`, `customers`, `profiles`) ditambah pencatatan dari server untuk aksi baca/ekspor data pribadi (`lihat_data_pribadi`, `ekspor_data_pribadi`).
- **Test:**
  - Vitest untuk perhitungan perubahan persen dan normalisasi sumber
  - Playwright: admin melihat ringkasan, mengganti rentang tanggal, mengekspor CSV, dan mitra yang membuka `/admin` ditolak
  - seed 100.000 event uji untuk mengecek kecepatan (< 3 detik)

## Tahap 7: P1

- Akun pemain opsional (magic link email + Google). Tautkan booking tamu dengan nomor WA yang sama setelah pemain mengisi nomornya di profil.
- Peran Pemantau di admin (hanya melihat Ringkasan & Rekap, tanpa data pribadi maupun menu Operasional/Log).
- Autentikasi dua langkah (TOTP) wajib untuk peran admin.
- Pencairan dana (`AD-36`) di Pembayaran & refund dan Laporan bulanan PDF (`AD-41`).
- Notifikasi e-tiket lewat email (Supabase atau layanan email). WhatsApp disiapkan sebagai antarmuka `Notifier`.

## Tahap 8: Rapikan dan deploy

- Audit aksesibilitas (axe) untuk halaman publik dan admin.
- Halaman error dan status kosong.
- README:
  - setup Supabase dari nol (migrate, seed, pg_cron)
  - variabel lingkungan
  - akun awal
  - cara deploy
- **Deploy ke Vercel:**
  - isi environment variables di Vercel (Production + Preview)
  - Production Branch diarahkan ke `supabase` setelah saya setujui
  - cek bahwa secret key tidak muncul di bundle browser (cari string kuncinya di `.next/static`)

Mulai dari Tahap 0.
