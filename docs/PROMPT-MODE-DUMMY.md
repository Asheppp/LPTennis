# Prompt: rombak LP Tennis jadi prototipe tanpa database

Salin semua teks di bawah garis ke Claude Code, di folder project LP Tennis yang sudah ada.

---

Rombak project LP Tennis ini menjadi **prototipe frontend tanpa database dan tanpa server**. Website ini untuk tugas kuliah. Klien ingin yang sederhana: semua data dummy, tetapi tampilan dan alur pemakaiannya harus terasa seperti aplikasi sungguhan. `docs/PRD.md` dan `docs/DESIGN.md` tetap jadi acuan tampilan dan fitur. Bagian teknis yang membutuhkan server diganti simulasi, sesuai bagian "Mode prototipe" di PRD.

## 0. Sebelum mulai

- Buat branch baru `prototype-dummy`. Jangan menghapus apa pun di branch utama.
- Baca `docs/PRD.md`, `docs/DESIGN.md`, dan kode yang sudah ada. Tulis rencana singkat: file yang dihapus, dipindah, dan dibuat. Tunggu konfirmasi saya sebelum mengeksekusi.

## 1. Target akhir

- Bisa jalan dengan `npm install` lalu `npm run dev`, **tanpa** PostgreSQL, Docker, file `.env`, atau akun layanan apa pun.
- `npm run build` menghasilkan situs statis (`output: "export"` di `next.config`), supaya bisa di-deploy gratis ke Vercel, Netlify, atau GitHub Pages.
- Semua halaman dan alur tetap bisa diklik dari awal sampai akhir:
  - cari venue → halaman venue → pilih jadwal → bayar (simulasi) → e-tiket
  - login sebagai mitra → dashboard
  - login sebagai admin → kelola venue

## 2. Yang dihapus

- Prisma, folder `prisma/`, semua migrasi, dan dependensi database
- Auth.js / Supabase dan semua API route yang membaca atau menulis database
- `PaymentProvider` sungguhan dan `Notifier`
- Variabel lingkungan yang tidak lagi dipakai
- Test yang membutuhkan database

Catat yang dihapus di `docs/DECISIONS.md`.

## 3. Yang tetap

- Next.js (App Router) + TypeScript + Tailwind
- Token desain, komponen, logo, dan semua halaman yang sudah ada
- Hero Timed Cards Opening, animasi masuk, dan animasi scroll (PRD 7, DESIGN.md 9)
- Aksesibilitas dan reduced motion

## 4. Lapisan data dummy

Buat folder `src/data/` dan `src/lib/store/`. Semua komponen hanya boleh mengambil data lewat fungsi di `src/lib/store/`, tidak membaca file data atau localStorage secara langsung. Dengan begitu, backend sungguhan bisa dipasang nanti tanpa mengubah komponen.

**Data statis** (`src/data/`):
- `venues.ts`
  - Pakai 19 venue dari `prisma/data/venues-semarang.json` (pindahkan ke `src/data/`) untuk nama, kecamatan, alamat, koordinat, dan jam buka.
  - Lengkapi field yang kosong dengan data dummy yang masuk akal:
    - jumlah dan jenis lapangan (sesuai `lapangan.rincian` bila ada)
    - harga off-peak Rp 80.000–150.000 dan prime time Rp 120.000–250.000
    - parkir, fasilitas, aturan, dan add-on
  - Tandai semua venue `dataContoh: true`.
  - Untuk demo, set 8 venue prioritas 1 sebagai `bisaBooking: true` dan `terverifikasi: true`. Pilih 5 di antaranya sebagai `unggulan` supaya carousel hero aktif. Sisanya tampil "Belum bermitra".
- `users.ts`: akun demo, yaitu 1 pemain, 2 mitra (masing-masing mengelola 1 venue), dan 1 admin. Tiap akun punya nama, email, dan password demo `demo123`.
- `bookings-seed.ts`: sekitar 40 booking contoh untuk 7 hari ke depan, supaya papan jadwal dan slot terisi terlihat realistis.

**Foto:**
- Untuk venue tanpa foto, pakai ilustrasi lapangan sesuai permukaan (DESIGN.md), tanpa teks placeholder.
- Siapkan dukungan foto dari `public/venues/{slug}/1.jpg` dan seterusnya. Kalau file ada, foto itu yang dipakai.
- Jangan hotlink gambar dari internet.

**Ketersediaan slot:**
- Dihitung dari gabungan `bookings-seed`, booking yang dibuat pengguna (localStorage), dan slot yang diblokir mitra.
- Untuk tanggal tanpa data, buat slot terisi secara deterministik dari `hash(slug + tanggal + jam)` sekitar 30%. Hasilnya harus sama setiap kali halaman dibuka, tidak acak tiap render.

**Penyimpanan perubahan:**
- Semua perubahan (booking baru, walk-in, blokir slot, check-in, edit harga dan profil venue, verifikasi dan unggulan dari admin, pengajuan venue) disimpan di `localStorage` dengan kunci berawalan `lptennis:`.
- Bungkus dengan try/catch. Kalau localStorage tidak tersedia, simpan di memori saja.
- Tambahkan tombol **"Reset data demo"** di footer dan di dashboard admin. Tombol ini menghapus semua kunci `lptennis:` lalu memuat ulang halaman.

## 5. Simulasi fitur

| Fitur | Cara simulasinya |
|---|---|
| Login | Halaman `/masuk` dengan form email + password. Di bawahnya ada tombol cepat "Masuk sebagai Pemain / Mitra / Admin". Sesi disimpan di localStorage. Rute `/mitra` dan `/admin` mengarahkan ke `/masuk` kalau perannya tidak sesuai |
| Daftar akun pemain | Form sederhana, akun disimpan di localStorage |
| Pilih jadwal & harga | Sama seperti sekarang. Harga dihitung dari data venue (off-peak / prime time, akhir pekan) |
| Kunci slot 15 menit | Setelah klik "Lanjut bayar", tampilkan hitung mundur 15:00. Kalau habis, booking batal dan slot kembali kosong |
| Pembayaran | Halaman pilih QRIS / e-wallet / VA. QRIS menampilkan QR dummy, VA menampilkan nomor dummy. Tombol "Saya sudah bayar (simulasi)" mengubah status jadi lunas. Ada label jelas "Mode demo: tidak ada uang yang ditagih" |
| E-tiket | Halaman tiket berisi kode booking (misal `LPT-7K3Q9`), detail booking, dan QR yang dibuat di browser (library `qrcode.react`). Ada tombol unduh/cetak |
| Riwayat booking | Halaman `/akun/booking` untuk pemain, dengan tombol reschedule dan batal (aturan 24 jam) |
| Dashboard mitra | Papan jadwal, walk-in, blokir slot, check-in, edit lapangan & harga, edit profil venue. Semua membaca dan menulis store, dan perubahannya langsung terlihat di halaman pemain |
| Pembayaran & pencairan (mitra) | Tabel transaksi dihitung dari booking lunas. Status pencairan dummy |
| Admin | Daftar venue dengan toggle Terverifikasi, Bisa booking, dan Unggulan (dengan urutan). Daftar pengajuan venue dengan tombol Setujui / Tolak. Tombol reset data demo |
| Pendaftaran venue | Form "Ajukan pendaftaran venue": nama pemilik, WhatsApp, email, nama venue, kecamatan, alamat, jumlah lapangan, pernyataan pengelola resmi. Tersimpan sebagai pengajuan dan muncul di admin. Kalau disetujui, venue baru muncul dengan status draf |
| Jarak dari lokasi | Geolocation API. Kalau ditolak, hitung dari titik Simpang Lima Semarang dan tulis "dari pusat kota" |
| Notifikasi WhatsApp/email | Cukup toast "E-tiket dikirim ke WhatsApp (simulasi)" |

## 6. Kejujuran data

- Tampilkan banner tipis di atas halaman: "Prototipe tugas · harga, jadwal, dan foto adalah data contoh". Banner bisa ditutup, dan statusnya disimpan.
- Jangan menampilkan nomor telepon asli venue. Pakai `08xx-xxxx-xxxx` sebagai contoh.
- Di halaman venue, tulis "Data contoh" di dekat harga.

## 7. Kualitas

- `npm run build` dan `npm run lint` lulus tanpa error, tanpa `.env`.
- Vitest untuk logika: harga, slot deterministik, kunci 15 menit, aturan reschedule 24 jam, dan reset data.
- Cek manual di lebar 360, 768, dan 1440 px.
- Perbarui README:
  - cara menjalankan
  - akun demo
  - cara reset data
  - cara deploy statis
  - penjelasan bahwa ini prototipe tanpa backend

Kerjakan per bagian (lapisan data → login → booking → dashboard mitra → admin → pendaftaran venue → rapikan). Setelah tiap bagian, berhenti dan beri ringkasan singkat beserta cara mencobanya.
