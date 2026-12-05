# LP Tennis — prototipe

Website pencarian, perbandingan jadwal kosong, dan booking lapangan tenis se-Kota Semarang,
dalam **mode prototipe tanpa backend** (PRD §1.1).

- Spesifikasi produk (v0.3, mode prototipe di §1.1): [docs/PRD.md](docs/PRD.md)
- Brief perombakan ke data dummy: [docs/PROMPT-MODE-DUMMY.md](docs/PROMPT-MODE-DUMMY.md)
- Panduan desain & animasi: [docs/DESIGN.md](docs/DESIGN.md)
- Catatan keputusan teknis: [docs/DECISIONS.md](docs/DECISIONS.md)
- Aturan project untuk asisten kode: [CLAUDE.md](CLAUDE.md) (merujuk [AGENTS.md](AGENTS.md))

## Kenapa tanpa backend?

Prototipe ini dibuat untuk tugas dan demo alur produk, jadi tidak memakai database, server, atau
layanan pembayaran sungguhan:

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

Butuh Node.js 20+ dan npm. Tidak perlu `.env`, Postgres, Docker, atau akun layanan apa pun.

```bash
npm install
npm run dev
```

Buka http://localhost:3000.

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

## Build & deploy statis

```bash
npm run build   # menghasilkan folder out/
npm start       # menyajikan out/ di http://localhost:3000 (tanpa dependensi tambahan)
```

`next.config.ts` memakai `output: 'export'`, jadi folder `out/` bisa diunggah ke hosting statis
apa pun (Netlify, Vercel, GitHub Pages, Cloudflare Pages, atau server web biasa). Tidak ada
environment variable yang wajib.

Opsional: isi `NEXT_PUBLIC_SITE_URL` (mis. `https://lptennis.example`) saat build supaya gambar
pratinjau Open Graph/Twitter (`public/og.png`) memakai URL lengkap domain hosting. Tanpa itu,
URL gambar memakai `http://localhost:3000`. Gambar dibuat ulang dengan
`node scripts/generate-og.mjs`.

Catatan halaman statis:

- Halaman venue bawaan dibuat saat build (`/venue/{slug}/`). Venue baru hasil pengajuan dibuat di
  browser, jadi memakai `/venue/baru?slug=…`.
- Pembayaran dan e-tiket memakai query string (`/pembayaran?kode=…`, `/tiket?kode=…`) karena kode
  booking baru ada setelah build.

## Foto venue

Simpan foto di `public/venues/{slug}/1.jpg`, `2.jpg`, dst. Skrip `scripts/scan-venue-photos.mjs`
berjalan otomatis sebelum `dev` dan `build` dan mencatat foto yang ada. Venue tanpa foto memakai
ilustrasi lapangan. Tidak ada hotlink ke situs lain.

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

## Stack

Next.js 16 (App Router, static export) · React 19 · TypeScript strict · Tailwind CSS v4 ·
`qrcode` untuk QR di browser · Vitest + Testing Library · Playwright + axe-core.
