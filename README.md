# LP Tennis

Website pencarian, perbandingan jadwal kosong, dan booking lapangan tenis se-Kota Semarang.

- Spesifikasi produk: [docs/PRD.md](docs/PRD.md)
- Panduan desain & animasi: [docs/DESIGN.md](docs/DESIGN.md)
- Catatan keputusan teknis: [docs/DECISIONS.md](docs/DECISIONS.md)

---

## Stack Utama

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (`strict`)
- **Styling:** Tailwind CSS v4 dengan CSS variables & token tema di `src/app/globals.css`
- **Database & ORM:** PostgreSQL + Prisma 6 (`booking_slots` unik `(court_id, tanggal, jam)`)
- **Autentikasi:** Auth.js v5 (`next-auth@beta`) berbasis peran (`pemain`, `mitra`, `admin`)
- **Validasi:** Zod pada semua form dan API route
- **Pembayaran:** Interface `PaymentProvider` (`MockPaymentProvider` untuk dev, `XenditProvider` mode sandbox)
- **Notifikasi:** Interface `Notifier` (`ConsoleNotifier` mencetak pesan WhatsApp & email ke console)
- **Pengujian:** Vitest + React Testing Library & Playwright E2E + `axe-core`

---

## Prasyarat

- Node.js 20+ (diuji pada Node v24) & npm 10+
- PostgreSQL 15+ (bisa memakai PostgreSQL eksternal seperti Supabase/Neon, atau server dev lokal bawaan Prisma `npx prisma dev`)

---

## Cara Instalasi

1. Clone repositori dan pasang dependensi:

   ```bash
   npm install
   ```

2. Salin `.env.example` menjadi `.env`:

   ```bash
   cp .env.example .env
   ```

   (Pada Windows PowerShell: `Copy-Item .env.example .env`)

3. Konfigurasi database di `.env`:
   - **Opsi A — PostgreSQL eksternal (Supabase / Neon / lokal):**
     Isi `DATABASE_URL`, `DIRECT_URL`, dan `SHADOW_DATABASE_URL` di `.env` sesuai kredensial database kamu.
   - **Opsi B — Server dev lokal bawaan Prisma (tanpa instal PostgreSQL/Docker terpisah):**
     Jalankan di terminal terpisah:
     ```bash
     npx prisma dev -n lp-tennis
     ```
     Lalu gunakan URL yang ditampilkan (`127.0.0.1:51217` dengan `?pgbouncer=true` untuk `DATABASE_URL`, tanpa `pgbouncer=true` untuk `DIRECT_URL`, dan `127.0.0.1:51218` untuk `SHADOW_DATABASE_URL`).

---

## Migrasi & Seed Data Contoh

```bash
npx prisma migrate dev
npx prisma db seed
```

Data seed membuat:

- **6 venue mitra contoh terverifikasi (`SEED_MODE=demo` / `all`):** `[Venue A]` s/d `[Venue F]` di Banyumanik, Candisari, Gajahmungkur, Gayamsari, Tembalang, dan Semarang Barat (5 di antaranya `unggulan = true` untuk hero beranda).
- **19 venue tenis nyata di Kota Semarang (`SEED_MODE=semarang` / `all`):** bersumber dari `prisma/data/venues-semarang.json` berstatus `info_saja` & `instansi` (`bisa_booking = false`, `terverifikasi = false`). Atur `SEED_MODE=semarang` di `.env` saat deploy production agar venue demo tidak ikut ter-seed, atau jalankan khusus `npm run seed:semarang`.
- **Akun contoh development** (kata sandi semua akun demo: `lptennis123`):
  - Admin: `admin@lptennis.id`
  - Mitra Selatan (`[Venue A]`–`[Venue C]`): `mitra@lptennis.id`
  - Mitra Timur & Barat (`[Venue D]`–`[Venue F]`): `mitra-timur@lptennis.id`
  - Pemain: `pemain@lptennis.id`

---

## Menjalankan Aplikasi

Mode pengembangan:

```bash
npm run dev
```

Mode produksi lokal:

```bash
npm run build
npm run start
```

Halaman penting:

- `/` — Beranda (Hero Timed Cards Opening, Form Cari, Masih kosong malam ini, Daftar Venue)
- `/venue/[slug]` — Detail venue, galeri, kartu info jarak/parkir/jam/lapangan, pilih jadwal & checkout
- `/pembayaran/[kode]` — Halaman pembayaran dengan hitung mundur kunci slot 15 menit
- `/tiket/[kode]` — E-tiket dengan QR code
- `/mitra` — Dashboard Mitra (peran `mitra`, khusus venue miliknya)
- `/admin` — Dashboard Admin (peran `admin`)
- `/styleguide` — Panduan desain & komponen dasar

---

## Menjalankan Pengujian & Pemeriksaan

```bash
# TypeScript type-check
npm run typecheck

# ESLint
npm run lint

# Prettier format check
npm run format:check

# Unit & integration test (Vitest — termasuk constraint unik booking_slots & transaksi konkuren)
npm run test

# End-to-End test & audit aksesibilitas/performa (Playwright)
npm run test:e2e
```

---

## Deploy ke Vercel + PostgreSQL

1. **Siapkan database PostgreSQL** (mis. Supabase atau Neon) dan catat:
   - `DATABASE_URL` (connection pooler URL, tambahkan `?pgbouncer=true` jika memakai PgBouncer)
   - `DIRECT_URL` (direct connection URL untuk menjalankan migrasi Prisma)
2. **Import repositori ke Vercel** dan atur Environment Variables:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `AUTH_SECRET` (string acak minimal 32 karakter)
   - `AUTH_URL` (`https://domain-kamu.vercel.app`)
   - `NEXT_PUBLIC_APP_URL` (`https://domain-kamu.vercel.app`)
   - `PAYMENT_PROVIDER` (`mock` untuk uji coba atau `xendit` untuk sandbox/produksi)
   - `XENDIT_SECRET_KEY` dan `XENDIT_WEBHOOK_TOKEN` (bila memakai `xendit`)
   - `TZ` (`Asia/Jakarta`)
3. **Jalankan migrasi & seed** ke database produksi:
   ```bash
   npx prisma migrate deploy
   npx prisma db seed
   ```
4. **Build command di Vercel:**
   `npx prisma generate && npm run build`
5. **Job pelepas kunci slot 15 menit:**
   Tambahkan Vercel Cron (atau scheduler eksternal setiap 1–5 menit) ke endpoint `GET /api/cron/release-locks`. Selain cron, setiap pengecekan jadwal dan transaksi booking baru juga otomatis melepas kunci yang kedaluwarsa.
