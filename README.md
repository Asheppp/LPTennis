# LP Tennis

Website pencarian, perbandingan jadwal kosong, dan booking lapangan tenis se-Kota Semarang.

Branch `supabase` sedang mengubah prototipe data dummy (branch `prototype-dummy`, diarsipkan)
menjadi **website dinamis dengan Supabase** (PRD v0.4 §1.1), bertahap sesuai
[docs/PROMPT-SUPABASE.md](docs/PROMPT-SUPABASE.md) dan
[docs/PROMPT-BOOKING-WA.md](docs/PROMPT-BOOKING-WA.md). **Status: Tahap 4 (login mitra/admin lewat Supabase Auth + Dashboard Mitra berbasis Supabase) selesai.**
Beranda, daftar venue, hero, dan halaman venue membaca data dan ketersediaan real-time dari Supabase,
serta pengajuan booking disimpan lewat server ke Supabase dengan konfirmasi WhatsApp, Cek pesanan,
dan e-tiket QR. Mitra mengelola venue lewat `/mitra` dengan akun Supabase; dashboard admin lengkap
(verifikasi venue, antrian semua venue, pengaturan) menyusul di Tahap 6.

- Spesifikasi produk (v0.4): [docs/PRD.md](docs/PRD.md)
- Website admin: [docs/PRD-ADMIN.md](docs/PRD-ADMIN.md) · [docs/DESIGN-ADMIN.md](docs/DESIGN-ADMIN.md)
- Langkah perpindahan ke Supabase: [docs/PROMPT-SUPABASE.md](docs/PROMPT-SUPABASE.md)
- Brief prototipe data dummy (arsip): [docs/PROMPT-MODE-DUMMY.md](docs/PROMPT-MODE-DUMMY.md)
- Panduan desain & animasi: [docs/DESIGN.md](docs/DESIGN.md)
- Catatan keputusan teknis: [docs/DECISIONS.md](docs/DECISIONS.md)
- Aturan project untuk asisten kode: [CLAUDE.md](CLAUDE.md) (merujuk [AGENTS.md](AGENTS.md))

## Data saat ini

Dengan `.env.local` terisi, venue, lapangan, harga, ketersediaan, booking, dan pembayaran dibaca
langsung dari Supabase. `src/data/` tetap menjadi sumber data awal (seed) dan cadangan tampilan
publik bila `.env.local` kosong.

- **Akun mitra dan admin** memakai Supabase Auth (email + kata sandi). Dashboard mitra dan admin
  dijaga di server: pengguna yang belum masuk diarahkan ke `/masuk`, dan peran yang tidak sesuai
  mendapat halaman penjelasan.
- **Data pemesan** hanya dibaca lewat RPC `security definer` yang memeriksa keanggotaan venue
  (`mitra_jadwal`, `mitra_antrian`, `mitra_booking_list`, `mitra_pembayaran`, `mitra_check_in`,
  `mitra_walk_in`). Nomor WhatsApp disamarkan di layar dan hanya dipakai lengkap di tautan WA.
- **Sisa mode prototipe**: tanpa `.env.local`, halaman publik memakai data contoh dan dashboard
  menampilkan pesan bahwa Supabase belum dikonfigurasi.

## Menjalankan

Butuh Node.js 20+ dan npm.

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Tanpa `.env.local` halaman publik tetap jalan dengan data contoh,
tetapi login mitra/admin dan booking online tidak aktif.

## Supabase

1. Buat proyek di [supabase.com](https://supabase.com) (region Singapore).
2. Salin `.env.example` menjadi `.env.local`, lalu isi dari dashboard Supabase,
   **Project Settings → API Keys** (URL di **Project Settings → Data API**):

   | Variabel                               | Isi                                                     | Dipakai di       |
   | -------------------------------------- | ------------------------------------------------------- | ---------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`             | Project URL, `https://<ref>.supabase.co`                | browser + server |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_…`) atau anon key lama | browser + server |
   | `SUPABASE_SECRET_KEY`                  | Secret key (`sb_secret_…`) atau service_role key lama   | **server saja**  |

   `.env.local` tidak di-commit. Secret key melewati RLS: jangan pernah diberi awalan
   `NEXT_PUBLIC_` atau dipakai di file `"use client"`.

3. Hubungkan Supabase CLI (terpasang sebagai devDependency) ke proyek, sekali saja:

   ```bash
   npx supabase login
   npm run db:link        # pilih proyek; butuh kata sandi database
   ```

Setelah `.env.local` terisi, `/mitra` dan `/admin` diarahkan ke `/masuk` bila belum masuk
dengan akun Supabase.

Mengisi database dari nol (proyek baru):

1. Terapkan migrasi: `npm run db:migrate` (atau lewat MCP Supabase).
2. Isi data venue: `npm run db:seed:data` (atau `npm run db:seed` bila CLI sudah di-link).
3. Unggah foto ke Storage: `npm run db:foto`.
4. Isi `SEED_*` di `.env.local` (email dan kata sandi ≥ 12 karakter) serta `SEED_WA_ADMIN` (nomor WA admin format `62…`), lalu jalankan `npm run db:seed:akun` dan `npm run db:seed:pengaturan`.
5. Masuk sebagai admin, lalu isi nomor WA admin dan instruksi bayar di **Pengaturan** (`/admin/pengaturan`) sebelum menerima booking sungguhan.
6. Cek kebijakan akses dan RPC booking: `npm run test:rls`.

| Skrip                        | Fungsi                                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| `npm run db:migrate`         | Terapkan migrasi di `supabase/migrations/` ke proyek yang terhubung                   |
| `npm run db:seed`            | Jalankan `supabase/seed.sql` di proyek yang terhubung (lewat CLI)                     |
| `npm run db:seed:generate`   | Buat ulang `supabase/seed.sql` dari data di `src/data/`                               |
| `npm run db:seed:data`       | Isi data venue lewat API dengan secret key (tanpa CLI); isinya sama dengan `seed.sql` |
| `npm run db:seed:akun`       | Buat/perbarui akun admin dan 2 mitra dari variabel `SEED_*` di `.env.local`           |
| `npm run db:seed:pengaturan` | Isi `settings.wa_admin` dari `SEED_WA_ADMIN` di `.env.local`                          |
| `npm run test:rls`           | Uji kebijakan RLS, RPC booking WA, analitik, dan RPC admin terhadap Supabase          |
| `npm run db:uji-beban`       | Isi 100.000 event uji, ukur RPC rekap admin (target < 3 detik), lalu hapus lagi       |
| `npm run db:types`           | Buat ulang `src/lib/supabase/database.types.ts` dari skema proyek                     |

Perintah yang mengubah database hosted meminta konfirmasi; untuk otomatisasi set
`SUPABASE_YES=1` di shell (bukan di `.env`).

Klien Supabase ada di `src/lib/supabase/`: `server.ts` (Server Component / route handler, sesi
dari cookie), `client.ts` (browser), dan `admin.ts` (secret key, ditandai `server-only`). Sesi
disegarkan oleh `src/proxy.ts` (pengganti `middleware.ts` di Next 16).

## Akun mitra & admin

Masuk di `/masuk` dengan **email** dan kata sandi. Akun dibuat oleh `npm run db:seed:akun` dari
variabel `SEED_*` di `.env.local`:

| Peran         | Email                      | Kata sandi                    | Catatan                        |
| ------------- | -------------------------- | ----------------------------- | ------------------------------ |
| Mitra OnoSant | `SEED_MITRA_ONOSANT_EMAIL` | `SEED_MITRA_ONOSANT_PASSWORD` | Mengelola OnoSant Tennis Court |
| Mitra Unity   | `SEED_MITRA_UNITY_EMAIL`   | `SEED_MITRA_UNITY_PASSWORD`   | Mengelola Unity Sports Center  |
| Admin         | `SEED_ADMIN_EMAIL`         | `SEED_ADMIN_PASSWORD`         | Semua venue + ringkasan admin  |

Pemain tidak perlu akun: booking dan Cek pesanan memakai kode booking + nomor WhatsApp. Akun
pemain opsional (F-12) menyusul di Tahap 7. Akun mitra baru dibuat admin dengan menyetujui
pengajuan venue atau lewat **Akun & mitra** (undangan email Supabase ke `/atur-sandi/`).

Lupa kata sandi: tautan di `/lupa-sandi` mengirim email atur ulang dari Supabase Auth. Atur
**Site URL** dan **Redirect URLs** di dashboard Supabase (Authentication → URL Configuration) ke
domain aplikasi + `/atur-sandi/` sebelum dipakai di produksi.

## Alur yang bisa dicoba

1. **Cari → venue → jadwal.** Filter kecamatan, permukaan, fasilitas, dan jam di beranda. Slot
   terisi di Supabase diambil dari `slot_availability` dan disegarkan secara real-time.
2. **Booking lewat WhatsApp (tanpa login).** Di halaman venue, pilih tanggal, lapangan, jam mulai,
   dan durasi 1–4 jam, isi nama + nomor WhatsApp, centang persetujuan data
   ([`/kebijakan-privasi`](/kebijakan-privasi)), lalu tekan **"Booking Sekarang"**. Jam ditahan
   sementara (`menunggu_konfirmasi`).
3. **Halaman konfirmasi** di `/booking/[kode]?t=[token]`: menampilkan ringkasan, hitung mundur
   batas konfirmasi, dan tombol **"Kirim konfirmasi via WhatsApp"** (`wa.me` dengan pesan terisi
   otomatis). Setelah admin mengonfirmasi ketersediaan dan menandai lunas, status berubah otomatis.
4. **Cek pesanan** (`/cek-pesanan`): masukkan kode booking + nomor WhatsApp untuk melihat status,
   kirim ulang WhatsApp, membuka e-tiket, atau membatalkan booking yang belum lunas.
5. **E-tiket** di `/tiket/[kode]?t=[token]`: tersedia setelah booking berstatus `lunas` atau
   `selesai`, berisi kode `LPT-XXXXX` dan QR untuk check-in di venue.
6. **Dashboard Mitra** (`/mitra`): papan jadwal + KPI, check-in kode/QR, walk-in, blokir slot,
   antrian konfirmasi dengan tautan WhatsApp (template dari `settings`; pemain bayar lewat QRIS
   atau tunai di tempat, yang menahan jam sampai 30 menit setelah jam main), semua booking, riwayat
   pembayaran, lapangan & tarif, profil venue, fasilitas, dan unggah foto.
7. **Panel admin** (`/admin`, khusus peran admin). Rentang tanggal, pembanding, dan filter
   (venue, kecamatan, perangkat, sumber) tersimpan di URL; setiap grafik punya "Lihat tabel".
   - **Ringkasan**: 6 KPI dengan perubahan vs periode sebelumnya, tren, panel "Perlu perhatian",
     sumber kunjungan, venue teratas, dan aktivitas terbaru.
   - **Rekap pengunjung** dan **Rekap pemesan**: tren, baru vs kembali, corong booking 8 langkah,
     perangkat, venue paling dilihat, halaman, pencarian, kota, heatmap jam ramai, dan booking
     per venue. Angka kunjungan ditandai "perkiraan".
   - **Daftar & detail pemesan**: WhatsApp/email disamarkan. Tombol mata membuka data lengkap dan
     tercatat di log. "Hapus data pribadi" ada di detail pemesan; booking tetap disimpan.
   - **Operasional**: antrian konfirmasi semua venue (segar otomatis tiap 30 detik), venue (status,
     verifikasi, booking online, unggulan seret-lepas), pengajuan venue (setujui → venue draf +
     undangan mitra), booking (filter, detail, check-in, batal, refund), pembayaran & refund,
     akun & mitra.
   - **Log aktivitas** dan **Pengaturan** (WA admin, instruksi bayar, template WA dengan
     pratinjau, batas waktu).
   - **Ekspor CSV** dibuat di server sesuai filter; setiap ekspor tercatat di log.
8. **Daftarkan venue** (`/daftar-venue`): pengajuan disimpan ke `venue_applications` lewat server
   action (Turnstile + rate limit 3 per jam per IP), lalu ditinjau di `/admin/pengajuan`. Tanpa
   `.env.local`, formulir tetap memakai alur prototipe di browser.
9. **Pencatatan kunjungan**: banner di kunjungan pertama (Setuju/Tolak). Setelah "Setuju", browser
   mengirim `page_view`, `search`, `filter_apply`, `venue_view`, `slot_select`, dan `checkout_start`
   ke `/api/track` (validasi Zod, buang bot, rate limit, tanpa IP), yang menulis `analytics_events`.
   "Tolak" berarti tidak ada event dari browser. `refresh_daily_stats()` berjalan tiap jam (pg_cron)
   dan event mentah > 13 bulan dihapus tiap hari. Halaman `/admin` dan `/mitra` tidak dicatat.

## Build & menjalankan produksi

```bash
npm run build
npm start       # next start di http://localhost:3000
```

Bukan static export lagi: aplikasi butuh server Next.js (proxy sesi login, nanti route handler dan
webhook). Target hosting: Vercel (Tahap 8).

Opsional: isi `NEXT_PUBLIC_SITE_URL` (mis. `https://lptennis.example`) saat build supaya gambar
pratinjau Open Graph/Twitter (`public/og.png`) memakai URL lengkap domain hosting. Tanpa itu,
URL gambar memakai `http://localhost:3000`. Gambar dibuat ulang dengan
`node scripts/generate-og.mjs`.

Catatan halaman:

- Halaman venue memakai rute dinamis `/venue/[slug]` (`dynamicParams = true`) dan venue baru
  mode prototipe memakai `/venue/baru?slug=…`.
- Konfirmasi booking (`/booking/[kode]?t=…`) dan e-tiket (`/tiket/[kode]?t=…`) dirender dinamis di
  server (`force-dynamic`) dan memvalidasi token akses.

## Foto venue

Dengan Supabase, foto venue disajikan dari bucket Storage `venue-photos` (`{slug}/{n}.jpg`,
baca publik). Baris `venue_photos` menyimpan path, teks alt, kategori, dan kredit sumber.
`npm run db:foto` mengunggah file dari `public/venues/{slug}/` ke bucket dan memperbarui path-nya
(aman dijalankan ulang). Mitra juga bisa mengunggah foto langsung dari tab **Profil venue & foto**
di `/mitra`; kebijakan Storage membatasi tulis/hapus ke folder `{slug}/` venue yang dikelolanya.

Tanpa `.env.local` (mode prototipe), foto dibaca dari `public/venues/{slug}/1.jpg`, `2.jpg`, dst.
Skrip `scripts/scan-venue-photos.mjs` berjalan otomatis sebelum `dev` dan `build` dan mencatat foto
yang ada. Venue tanpa foto memakai ilustrasi lapangan. Tidak ada hotlink ke situs lain.

Saat ini 10 venue punya foto yang diunduh dari halaman publik (AYO Indonesia, Trip.com, Saraga,
BPPLOP Jateng). Sumber, teks alt, dan kategorinya dicatat di `foto` pada
`src/data/venues-semarang.json`, dan kreditnya selalu tampil di halaman venue. Foto ini hanya
untuk prototipe; ganti dengan foto dari pengelola sebelum dipublikasikan.

## Pemeriksaan

```bash
npm run typecheck
npm run lint
npm test          # Vitest: harga, normalisasi WA, template, durasi, proxy, store, rentang & CSV admin
npm run test:rls  # Vitest: RLS, RPC booking WhatsApp, analitik, dan RPC admin terhadap Supabase
npm run test:e2e  # Playwright: hero, styleguide, audit axe, login & dashboard (butuh Chrome)
npm run test:e2e:booking # Playwright: booking WhatsApp (HP), daftar venue, pencatatan kunjungan, panel admin
npm run db:uji-beban     # 100.000 event uji → waktu RPC rekap admin (< 3 detik), lalu dibersihkan
```

`test:e2e` memakai `.env.local` dan akun `SEED_*` (login Supabase, penjagaan peran, semua tab
dashboard mitra, audit axe), sedangkan `test:e2e:booking` menjalankan seluruh alur booking
WhatsApp di viewport HP lewat `playwright.supabase.config.ts`. Kedua konfigurasi mengisi pilihan
banner pencatatan dengan "Tolak" (`storageState`) supaya banner tidak menutupi tombol yang diuji;
`e2e/analitik.spec.ts` membuat konteks browser sendiri tanpa pilihan itu.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS v4 · Supabase
(`@supabase/supabase-js`, `@supabase/ssr`, Supabase CLI) · `qrcode` untuk QR di browser ·
Vitest + Testing Library · Playwright + axe-core.
