# LP Tennis

Website pencarian, perbandingan jadwal kosong, dan booking lapangan tenis se-Kota Semarang.

Branch `supabase` sedang mengubah prototipe data dummy (branch `prototype-dummy`, diarsipkan)
menjadi **website dinamis dengan Supabase** (PRD v0.4 §1.1), bertahap sesuai
[docs/PROMPT-SUPABASE.md](docs/PROMPT-SUPABASE.md). **Status: Tahap 2 (data venue dari Supabase) selesai.**
Beranda, daftar venue, hero, dan halaman venue membaca venue, harga, fasilitas, foto (Storage),
dan jam terisi dari Supabase; diperbarui paling lambat 60 detik. Booking masih tersimpan di
browser sampai Tahap 3, login mitra/admin di Tahap 4.

- Spesifikasi produk (v0.4): [docs/PRD.md](docs/PRD.md)
- Website admin: [docs/PRD-ADMIN.md](docs/PRD-ADMIN.md) · [docs/DESIGN-ADMIN.md](docs/DESIGN-ADMIN.md)
- Langkah perpindahan ke Supabase: [docs/PROMPT-SUPABASE.md](docs/PROMPT-SUPABASE.md)
- Brief prototipe data dummy (arsip): [docs/PROMPT-MODE-DUMMY.md](docs/PROMPT-MODE-DUMMY.md)
- Panduan desain & animasi: [docs/DESIGN.md](docs/DESIGN.md)
- Catatan keputusan teknis: [docs/DECISIONS.md](docs/DECISIONS.md)
- Aturan project untuk asisten kode: [CLAUDE.md](CLAUDE.md) (merujuk [AGENTS.md](AGENTS.md))

## Data saat ini (prototipe, sementara)

Sampai Tahap 2–4 selesai, halaman masih memakai data dummy dari prototipe:

- **Data statis** ada di `src/data/`: 19 venue tenis Semarang (nama, kecamatan, alamat, koordinat,
  jam buka dari riset Google Maps), dilengkapi harga, lapangan, fasilitas, akun demo, dan sekitar
  40 booking contoh untuk 7 hari ke depan. Semua venue bertanda `dataContoh: true`; nomor telepon
  asli tidak pernah ditampilkan (`08xx-xxxx-xxxx`).
- **Perubahan pengguna** (login, booking, walk-in, blokir slot, edit venue, pengajuan venue)
  disimpan di `localStorage` dengan awalan `lptennis:`. Kalau localStorage tidak tersedia, data
  disimpan di memori selama halaman terbuka.
- **Semua akses data lewat `src/lib/store/`.** Komponen tidak membaca `src/data/` atau
  localStorage langsung, jadi backend sungguhan bisa dipasang nanti cukup dengan mengganti isi
  folder itu.
- **Pembayaran dan notifikasi disimulasikan.** Tidak ada uang yang ditagih; "E-tiket dikirim ke
  WhatsApp" hanya berupa notifikasi di layar.
- Data demo tersimpan **per browser**: booking di satu perangkat tidak terlihat di perangkat lain.

## Menjalankan

Butuh Node.js 20+ dan npm.

```bash
npm install
npm run dev
```

Buka http://localhost:3000. Tanpa `.env.local` aplikasi tetap jalan dalam mode prototipe
(dashboard /mitra dan /admin memakai login dummy).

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
4. Isi `SEED_*` di `.env.local` (email dan kata sandi ≥ 12 karakter), lalu `npm run db:seed:akun`.
5. Cek kebijakan akses: `npm run test:rls`.

| Skrip                      | Fungsi                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `npm run db:migrate`       | Terapkan migrasi di `supabase/migrations/` ke proyek yang terhubung                   |
| `npm run db:seed`          | Jalankan `supabase/seed.sql` di proyek yang terhubung (lewat CLI)                     |
| `npm run db:seed:generate` | Buat ulang `supabase/seed.sql` dari data di `src/data/`                               |
| `npm run db:seed:data`     | Isi data venue lewat API dengan secret key (tanpa CLI); isinya sama dengan `seed.sql` |
| `npm run db:seed:akun`     | Buat/perbarui akun admin dan 2 mitra dari variabel `SEED_*` di `.env.local`           |
| `npm run test:rls`         | Uji kebijakan RLS terhadap proyek Supabase sungguhan                                  |
| `npm run db:types`         | Buat ulang `src/lib/supabase/database.types.ts` dari skema proyek                     |

Perintah yang mengubah database hosted meminta konfirmasi; untuk otomatisasi set
`SUPABASE_YES=1` di shell (bukan di `.env`).

Klien Supabase ada di `src/lib/supabase/`: `server.ts` (Server Component / route handler, sesi
dari cookie), `client.ts` (browser), dan `admin.ts` (secret key, ditandai `server-only`). Sesi
disegarkan oleh `src/proxy.ts` (pengganti `middleware.ts` di Next 16).

## Akun demo

Masuk di `/masuk` dengan **username** dan kata sandi. Kata sandi akun bawaan = nama peran + `123`.

| Peran         | Username      | Kata sandi  | Catatan                        |
| ------------- | ------------- | ----------- | ------------------------------ |
| Pemain        | `pemain`      | `pemain123` | Sudah punya 3 booking contoh   |
| Mitra OnoSant | `mitra`       | `mitra123`  | Mengelola OnoSant Tennis Court |
| Mitra Unity   | `mitra.unity` | `mitra123`  | Mengelola Unity Sports Center  |
| Admin         | `admin`       | `admin123`  |                                |

Akun pemain baru bisa dibuat di `/daftar` (dengan username sendiri). Akun mitra baru dibuat
otomatis saat admin menyetujui pengajuan dari `/daftar-venue`: username dari bagian depan email
pengaju (diberi akhiran angka bila sudah dipakai, tampil di notifikasi admin), kata sandi `mitra123`.

## Alur yang bisa dicoba

1. **Cari → venue → jadwal.** Filter kecamatan, permukaan, fasilitas, dan jam di beranda. Slot
   terisi berasal dari booking contoh, booking kamu, blokir mitra, dan sekitar 30% slot yang
   ditandai terisi secara deterministik.
2. **Booking.** Pilih jam, isi data (terisi otomatis kalau sudah masuk), tekan "Bayar Sekarang".
   Slot dikunci 15 menit.
3. **Pembayaran (simulasi)** di `/pembayaran?kode=…`: pilih QRIS, e-wallet, atau VA contoh, lalu
   "Saya sudah bayar (simulasi)". Kalau 15 menit habis, slot dilepas lagi.
4. **E-tiket** di `/tiket?kode=…`: kode `LPT-XXXXX`, QR dibuat di browser, bisa diunduh atau
   dicetak.
5. **Booking Saya** (`/akun/booking`): reschedule atau batal. Reschedule dan refund penuh hanya
   sampai 24 jam sebelum main.
6. **Dashboard Mitra** (`/mitra`): papan jadwal, walk-in, blokir slot, check-in dengan kode atau
   isi QR, lapangan & tarif, profil & foto, pembayaran & pencairan. Perubahan langsung terlihat di
   halaman pemain, termasuk di tab lain.
7. **Dashboard Admin** (`/admin`): toggle Terverifikasi / Bisa booking / Unggulan, urutan venue
   unggulan hero, pengajuan venue (setujui → venue draf + akun mitra), transaksi & refund,
   pencairan.
8. **Daftarkan venue** (`/daftar-venue`) → setujui di admin → masuk dengan username dari
   notifikasi admin dan `mitra123` → terbitkan dan nyalakan booking di admin → venue tampil di `/venue/baru?slug=…`.

## Reset data demo

Tombol **"Reset data demo"** ada di Dashboard Admin (sidebar dan tab "Data demo"). Tombol ini menghapus semua kunci `lptennis:` di browser lalu memuat ulang halaman.
Bisa juga lewat DevTools → Application → Local Storage.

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

Catatan halaman (sampai data pindah ke Supabase):

- Halaman venue bawaan dibuat saat build (`/venue/{slug}/`). Venue baru hasil pengajuan dibuat di
  browser, jadi memakai `/venue/baru?slug=…`.
- Pembayaran dan e-tiket memakai query string (`/pembayaran?kode=…`, `/tiket?kode=…`) karena kode
  booking baru ada setelah build.

## Foto venue

Dengan Supabase, foto venue disajikan dari bucket Storage `venue-photos` (`{slug}/{n}.jpg`,
baca publik). Baris `venue_photos` menyimpan path, teks alt, kategori, dan kredit sumber.
`npm run db:foto` mengunggah file dari `public/venues/{slug}/` ke bucket dan memperbarui path-nya
(aman dijalankan ulang). Unggahan langsung oleh mitra menyusul di Tahap 4.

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
npm test          # Vitest: harga, slot deterministik, kunci 15 menit, aturan 24 jam, reset, dll.
npm run test:e2e  # Playwright: hero, styleguide, audit axe, alur demo (butuh Chrome)
```

E2E saat ini menguji alur data dummy, jadi dev server untuk tes dijalankan dengan env Supabase
dikosongkan (`playwright.config.ts`).

## Stack

Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS v4 · Supabase
(`@supabase/supabase-js`, `@supabase/ssr`, Supabase CLI) · `qrcode` untuk QR di browser ·
Vitest + Testing Library · Playwright + axe-core.
