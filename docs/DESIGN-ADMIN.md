# DESIGN-ADMIN.md: Website Admin LP Tennis

Panduan tampilan panel admin. Dokumen ini **melanjutkan DESIGN.md**: logo, token warna, tipografi, radius, dan aturan aksesibilitas tetap sama. Yang berbeda hanya kepadatan dan komponen khusus admin.

- Kebutuhan fitur: PRD-ADMIN.md
- Versi: 0.2, 10 Desember 2026 (0.1: 9 Desember 2026)

---

## 1. Prinsip

1. **Angka dulu, hiasan belakangan.** Tidak ada animasi hero, foto besar, atau gradasi. Fokus ke angka, grafik, dan tabel.
2. **Padat tapi lega.** Lebih rapat dari website publik supaya banyak data muat di satu layar, tetapi target klik tetap minimal 36 px untuk pointer halus (mouse/trackpad) dan 44 px di layar sentuh (`@media (pointer: coarse)`). Ini **pengecualian resmi** dari aturan 44 px di DESIGN.md, khusus panel admin; 36 px tetap di atas batas WCAG 2.2 AA (24 px).
3. **Setiap angka bisa ditelusuri.** Kartu angka dan titik grafik bisa diklik untuk membuka rincian atau tabel yang sudah terfilter.
4. **Konsisten dengan website publik.** Logo, warna navy, dan font sama, supaya terasa satu produk.
5. **Data pribadi disamarkan secara default.** Lihat bagian 7.

## 2. Tata letak

```
┌──────────────┬───────────────────────────────────────────────────────┐
│              │  Judul halaman        [Rentang tanggal ▾] [Filter] [⤓] │  ← topbar 64 px
│  Sidebar     ├───────────────────────────────────────────────────────┤
│  248 px      │  Chip filter aktif (bila ada)                         │
│  navy-900    │  ┌────────┐┌────────┐┌────────┐┌────────┐             │
│              │  │ Kartu  ││ Kartu  ││ Kartu  ││ Kartu  │  ← KPI      │
│  Logo        │  └────────┘└────────┘└────────┘└────────┘             │
│  Menu        │  ┌──────────────────────────┐┌──────────────┐         │
│              │  │ Grafik tren (8 kolom)    ││ Panel (4)    │         │
│              │  └──────────────────────────┘└──────────────┘         │
│  Akun        │  ┌───────────────────────────────────────────┐        │
│              │  │ Tabel                                     │        │
└──────────────┴───────────────────────────────────────────────────────┘
```

- **Grid konten:** 12 kolom, gap 20 px, padding 24 px, lebar maksimal 1440 px.
- **Latar konten:** `bg` (`#F4F7FB`). Kartu putih dengan garis `border` (`#DFE6EF`), radius 14 px, tanpa bayangan.
- **Sidebar:** navy-900, lebar 248 px, bisa diciutkan jadi 72 px (ikon saja, tooltip berisi nama menu). Di bawah 1024 px berubah jadi laci yang dibuka dari tombol menu.
- **Topbar:** putih, menempel di atas saat scroll, berisi judul halaman, pemilih rentang tanggal, tombol filter, dan tombol ekspor.

### Menu sidebar

```
LP Tennis  Admin

RINGKASAN
  Ringkasan
REKAP
  Pengunjung
  Pemesan
OPERASIONAL
  Venue
  Pengajuan venue        (badge jumlah menunggu)
  Booking
  Pembayaran & refund    (badge refund menunggu)
  Akun & mitra
LAINNYA
  Laporan                (P1, hadir di Tahap 7)
  Log aktivitas
────────
  [Avatar] Nama · Peran  (Admin / Pemantau)
  Lihat website  ↗
  Keluar
```

Menu aktif: latar `navy-700` (`#13315C`), teks putih, garis kiri 3 px `sky-300`. Menu lain: teks `muted-dark` (`#C3D3E8`). Label grup: 11 px huruf kapital, jarak huruf 1 px, `#7F93AE`. Untuk peran **Pemantau**, grup `OPERASIONAL` dan `Log aktivitas` disembunyikan; hanya `RINGKASAN` dan `REKAP` (dan `Laporan` bila sudah aktif) yang tampil.

## 3. Tipografi admin

| Peran | Font | Ukuran / berat |
|---|---|---|
| Judul halaman | Plus Jakarta Sans | 24 px / 800 |
| Judul kartu & panel | Plus Jakarta Sans | 15 px / 700 |
| Angka KPI | Plus Jakarta Sans | 28 px / 800, angka tabular |
| Teks tabel | Inter | 14 px / 400, angka tabular dan rata kanan |
| Label, keterangan | Inter | 12 sampai 13 px / 500, warna `muted` |

Semua angka memakai `font-variant-numeric: tabular-nums`. Format: `12.480` (titik ribuan), `Rp 3.250.000`, `4,8%` (koma desimal), tanggal `9 Des 2026`, jam `19.00`.

## 4. Warna data

Warna UI tetap mengikuti DESIGN.md. Untuk grafik dipakai palet berikut, semuanya memiliki kontras minimal 3:1 terhadap putih.

**Kategori** (urutan tetap, dipakai untuk sumber kunjungan, perangkat, venue):

| No | Hex | Contoh pemakaian |
|---|---|---|
| 1 | `#1D4E89` biru | Seri utama / "Google" |
| 2 | `#D0692B` oranye | Seri kedua / "Instagram" |
| 3 | `#2A8C80` tosca (dari daun palem logo) | "WhatsApp" |
| 4 | `#7F6BB8` ungu | "Langsung" |
| 5 | `#A8841A` kuning tua | kategori kelima (mis. "Facebook" / "TikTok") |
| 6 | `#7A8CA3` abu-biru | "Lainnya", selalu terakhir |

Maksimal 6 kategori per grafik (5 kategori teratas berdasarkan nilai + "Lainnya"). Sisanya digabung ke "Lainnya".

**Berurutan** (heatmap): 6 tingkat dari `#EAF5FF` → `#B9DCF7` → `#7FB4E3` → `#3F7FC0` → `#1D4E89` → `#0B2545`. Sel kosong `#F4F7FB` dengan garis `#DFE6EF`. Teks di sel gelap berwarna putih.

**Naik/turun** (perubahan dibanding periode sebelumnya):
- Naik: token `success` (`#166534`) + ikon panah atas
- Turun: token `danger` (`#B42318`) + ikon panah bawah
- Tetap (di bawah ±1%): `muted` + tanda "–"

Selalu pakai ikon panah dan tanda +/−, jangan hanya warna. Untuk angka yang naiknya justru buruk (pembatalan, refund), warna dibalik.

**Status** (sama dengan papan jadwal di DESIGN.md): lunas `#1D4E89`, menunggu bayar `#F2B544`, dikunci `#8FD0FF`, batal/hangus `#66768A`, refund `danger` (`#B42318`), selesai `success` (`#166534`). Merah dan hijau memakai token yang sudah ada di `globals.css`, supaya tidak ada dua warna merah/hijau yang berbeda. Badge status: latar warna 12% + teks warna gelap + titik warna, tidak hanya warna latar.

## 5. Komponen

### 5.1 Kartu KPI

```
┌─────────────────────────────┐
│ Pengunjung unik        (i)  │  ← label 13 px muted + ikon info (definisi)
│ 12.480                      │  ← 28 px / 800
│ ▲ +18,2% vs 7 hari sebelumnya│  ← 12 px, hijau/merah
│ ▁▂▃▅▄▆▇ (sparkline)         │  ← 32 px tinggi, opsional
└─────────────────────────────┘
```
- Ikon info menampilkan definisi dari PRD-ADMIN bagian 4.
- Angka pengunjung diberi keterangan kecil "perkiraan".
- Klik kartu → halaman rekap terkait dengan filter yang sama.
- Saat memuat: kerangka abu-abu dengan tinggi yang sama, tanpa spinner.

### 5.2 Kartu grafik

- Header: judul + keterangan singkat (misalnya "Per hari, WIB"), pilihan Hari/Minggu/Bulan di kanan, tombol "Lihat tabel".
- Area grafik minimal 240 px tinggi. Sumbu Y mulai dari 0 untuk batang.
- Tooltip saat hover/tap: tanggal + semua seri + perubahan.
- Legenda di atas grafik, bisa diklik untuk menyembunyikan seri.
- "Lihat tabel" menukar grafik dengan tabel data yang sama (untuk aksesibilitas dan salin angka).

### 5.3 Jenis grafik per kebutuhan

| Kebutuhan | Grafik | Catatan |
|---|---|---|
| Tren pengunjung dan booking | Garis | Maksimal 3 seri. Booking di sumbu kanan dengan garis putus-putus |
| Pengunjung baru vs kembali | Batang bertumpuk per periode | 2 warna: biru (baru), tosca (kembali) |
| Sumber kunjungan, perangkat | Batang horizontal + tabel | Hindari diagram lingkaran |
| Venue paling dilihat | Tabel dengan batang kecil di dalam sel | Konversi rendah ditandai badge "Perlu dicek" |
| Corong booking | Batang horizontal menurun | Tiap langkah: jumlah, % dari awal, % dari langkah sebelumnya. Penurunan terbesar disorot |
| Jam ramai / waktu kunjungan | Heatmap 7 hari × jam buka | Skala berurutan, angka di dalam sel saat hover |
| Perbandingan antar venue | Tabel | Bisa diurutkan per kolom |

Library grafik yang disarankan: **Recharts** (sudah umum di React). Animasi grafik dibatasi 300 ms dan dimatikan saat `prefers-reduced-motion`.

### 5.4 Tabel data

- Header menempel saat scroll, latar `#F7F9FC`, teks 12 px huruf kapital `muted`.
- Baris 48 px (padat: 40 px, bisa dipilih). Garis pemisah `border`, hover `#F4F7FB`.
- Angka rata kanan, teks rata kiri. Kolom bisa diurutkan (ikon panah di header aktif).
- Kolom pertama menempel saat tabel digeser menyamping.
- Paginasi di bawah: 25 / 50 / 100 per halaman + "Menampilkan 1–25 dari 312".
- Aksi baris di kanan: tombol ikon ⋯ yang membuka menu (Lihat, Ubah, Batalkan…).
- Baris yang dipilih (checkbox) memunculkan bar aksi massal di atas tabel.
- Kotak cari di atas kanan, langsung menyaring dengan jeda 300 ms.

### 5.5 Pemilih rentang tanggal

- Tombol di topbar menampilkan rentang aktif, misalnya "1 Des – 7 Des 2026".
- Panel berisi daftar cepat di kiri (Hari ini, Kemarin, 7 hari, 30 hari, Bulan ini, Bulan lalu, Tahun ini) dan kalender dua bulan di kanan.
- Saklar "Bandingkan dengan periode sebelumnya", aktif secara default.
- Tombol Terapkan dan Batal. Rentang tersimpan di URL.

### 5.6 Filter

- Tombol "Filter" di topbar membuka panel samping kanan (lebar 360 px) berisi venue, kecamatan, perangkat, dan sumber.
- Filter aktif tampil sebagai chip di bawah topbar, dengan ikon x untuk menghapus dan link "Reset semua".

### 5.7 Status, dialog, dan pesan

- **Badge status:** lihat bagian 4.
- **Dialog konfirmasi** untuk tindakan yang tidak bisa dibatalkan (hapus data pemesan, refund, tolak pengajuan): judul jelas, ringkasan dampak, kolom alasan bila perlu, tombol utama merah (token `danger`, `#B42318`) dengan teks spesifik ("Hapus data pemesan", bukan "OK").
- **Toast:** pojok kanan bawah, 4 detik, untuk konfirmasi sukses. Error tetap tampil sampai ditutup.
- **Status kosong:** ikon garis + kalimat singkat + aksi ("Belum ada kunjungan di rentang ini. Coba pilih 30 hari").
- **Status error:** pesan + tombol "Coba lagi". Tidak menampilkan pesan teknis mentah.

## 6. Halaman

### 6.1 Ringkasan
1. Baris KPI: Pengunjung unik · Kunjungan · Booking lunas · Pendapatan · Konversi · Okupansi (6 kartu, 2 baris di tablet)
2. Grafik tren kunjungan + booking lunas (8 kolom) | Panel "Perlu perhatian" (4 kolom)
3. Sumber kunjungan (6 kolom) | Venue teratas (6 kolom)
4. Aktivitas terbaru (12 kolom)

### 6.2 Rekap pengunjung
1. KPI: Pengunjung unik · Kunjungan · Tampilan halaman · Pengunjung baru (%)
2. Tren (12 kolom), dengan pilihan Hari/Minggu/Bulan
3. Corong booking (12 kolom)
4. Sumber kunjungan (6) | Perangkat (6)
5. Venue paling dilihat (12)
6. Halaman teratas (6) | Pencarian populer (6)
7. Waktu kunjungan, heatmap (8) | Kota pengunjung (4)

### 6.3 Rekap pemesan
1. KPI: Pemesan unik · Pemesan baru · Rata-rata booking per pemesan · Rata-rata nilai booking
2. Pemesan baru vs kembali per periode (12)
3. Booking per venue, tabel (12)
4. Jam ramai, heatmap (12)
5. Tombol ke Daftar pemesan

### 6.4 Daftar & detail pemesan
- Diakses dari tombol "Daftar pemesan" pada Rekap pemesan (khusus peran **Admin**; disembunyikan untuk **Pemantau**).
- Daftar: tabel (lihat PRD AD-23), nomor WA disamarkan dengan tombol mata untuk menampilkan (tercatat di log).
- Detail: panel kiri berisi profil (nama, WA, email, punya akun, pemesan sejak, total belanja), panel kanan berisi tab Riwayat booking dan Jalur kunjungan (daftar event terakhir sebelum booking). Tombol "Hapus data pribadi" di bagian bawah, berwarna merah.

### 6.5 Venue
- Tabel venue + saklar inline untuk Terverifikasi, Bisa booking, Unggulan.
- Halaman ubah venue dengan tab: Info, Lapangan & tarif, Foto, Fasilitas & aturan, Mitra.
- Venue unggulan: daftar kartu kecil (foto + nama) yang bisa diseret untuk mengatur urutan, dengan pratinjau hero kecil di kanan.

### 6.6 Pengajuan venue
- Tabs: Menunggu · Disetujui · Ditolak.
- Detail pengajuan di panel samping: data pemilik dan venue, tombol "Hubungi via WhatsApp", lalu Setujui / Tolak.

### 6.7 Booking, pembayaran & refund
- **Booking:** tabel booking dengan filter status, venue, tanggal main, tanggal dibuat, serta kotak cari kode/nama/WA. Detail booking: ringkasan, jadwal, pemesan (disamarkan), pembayaran, riwayat status (garis waktu), tombol Check-in / Batalkan.
- **Pembayaran & refund:** daftar pembayaran dan status refund (tabs: Semua pembayaran · Menunggu refund · Selesai, plus tab **Pencairan dana** di P1 / AD-36). Aksi proses refund membuka dialog konfirmasi dengan alasan wajib diisi.

### 6.8 Akun & mitra, Laporan, Log aktivitas
- Akun: tabel dengan peran, venue yang dikelola, status, terakhir masuk, tombol Undang akun.
- Laporan: pilih bulan → pratinjau laporan satu halaman → Unduh PDF / Cetak.
- Log: tabel waktu, pengguna, aksi, objek, dengan detail "sebelum → sesudah" yang bisa dibuka.

## 7. Data pribadi di tampilan

- Nomor WA disamarkan: `0812••••7890`. Email: `ra••••@gmail.com`.
- Tombol mata untuk melihat penuh hanya muncul bagi peran admin. Setiap klik tercatat di log.
- Untuk peran pemantau: data pribadi selalu disamarkan atau tidak diakses (halaman Daftar & detail pemesan, tombol mata, tombol ubah, dan ekspor data pribadi disembunyikan).
- Di layar ekspor yang berisi data pribadi, tampilkan peringatan singkat: "File ini berisi data pribadi pemesan. Simpan dengan aman dan jangan dibagikan."

## 8. Responsif

| Lebar | Perilaku |
|---|---|
| ≥ 1280 px | Tata letak penuh, sidebar terbuka |
| 1024–1279 px | Sidebar bisa diciutkan, KPI 3 per baris |
| 768–1023 px | Sidebar jadi laci, grafik 1 kolom, KPI 2 per baris |
| < 768 px | Mode baca: KPI 2 per baris, grafik penuh lebar, tabel bergeser menyamping dengan kolom pertama menempel, aksi massal disembunyikan |

## 9. Gerak

- Hanya transisi singkat: hover dan klik 120 ms, panel dan dialog 200 ms, grafik masuk 300 ms.
- Tidak ada animasi saat scroll.
- Semua dimatikan saat `prefers-reduced-motion`.

## 10. Aksesibilitas

- Kontras teks minimal 4.5:1, elemen grafik minimal 3:1.
- Setiap grafik punya tombol "Lihat tabel" dan `aria-label` yang merangkum isinya (misalnya "Kunjungan 7 hari terakhir, naik 18% dibanding periode sebelumnya").
- Semua kontrol bisa dipakai dengan keyboard. Urutan fokus: sidebar → topbar → konten.
- Tabel memakai elemen `<table>` asli dengan `<th scope>`.
