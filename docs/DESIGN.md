# DESIGN.md: LP Tennis

Panduan tampilan website booking lapangan tenis LP Tennis.

- Kanvas desain: https://claude.ai/artifact/HP945VXBno1ZzAs3eKiXRE
- Kebutuhan produk: PRD.md
- Versi: 0.2, 4 Desember 2026 (tambah bagian 9, Gerak & animasi)

---

## 1. Brand

### Nama
**LP Tennis.** LP adalah singkatan komunitas Lautan Pasir, tetapi kepanjangannya tidak ditulis di logo atau header. Di footer cukup tertulis "© 2026 LP Tennis".

### Logo (varian A, dipakai)
- **Ikon:** logo komunitas (daun palem tosca + gelombang biru ke cyan), latar putih sudah dihapus dan dipotong persegi. File: `lp-logo.png` (256 × 256, PNG transparan), tersimpan sebagai aset di kanvas.
- **Di atas latar gelap:** ikon diletakkan di kotak terang `#F4F7FB`, sudut 12 px, karena tosca kurang kontras di atas navy. Ukuran kotak 48 px (header situs) / 44 px (dashboard), ikon 40 / 36 px.
- **Di atas latar terang:** ikon tanpa kotak.
- **Wordmark:**
  - "LP": Plus Jakarta Sans 800, letter-spacing −1 px, warna putih (latar gelap) atau `#0B2545` (latar terang)
  - "Tennis": Kanit Italic 500, warna `#8FD0FF` (latar gelap) atau `#1D6FB8` (latar terang)
  - Jarak "LP" ke "Tennis": 3 px (2 px di dashboard), sejajar baseline
  - Jarak ikon ke wordmark: 12 px
- **Ukuran di header:** LP 26 px / Tennis 24 px. Dashboard: 22 / 20 px.

Varian B ("LP" Kanit Italic 700 besar + "TENNIS" Kanit Italic 600 berspasi di bawahnya) dan C ("lptennis" huruf kecil) disimpan di papan Variasi Logo sebagai arsip, tidak dipakai.

## 2. Warna

| Token | Hex | Dipakai untuk |
|---|---|---|
| `navy-900` | `#0B2545` | Header, menu samping dashboard, tombol utama, chip aktif, bagian mitra |
| `navy-700` | `#13315C` | Panel di dalam header (Masih kosong malam ini) |
| `navy-600` | `#24497A` | Garis kartu di latar gelap, slot terisi di hero |
| `blue-600` | `#1D4E89` | Link, angka langkah, ikon kecil |
| `blue-500` | `#1D6FB8` | "Tennis" di logo latar terang |
| `sky-300` | `#8FD0FF` | Aksen: tombol sekunder di latar gelap, jam kosong, "Tennis" di logo latar gelap |
| `sky-100` | `#DDF0FF` | Latar metode bayar terpilih |
| `ink` | `#0F1B2D` | Teks utama |
| `muted` | `#4A5A70` | Teks sekunder, label |
| `muted-dark` | `#C3D3E8` | Teks sekunder di latar gelap |
| `bg` | `#F4F7FB` | Latar halaman |
| `surface` | `#FFFFFF` | Kartu |
| `border` | `#DFE6EF` | Garis kartu |
| `border-strong` | `#C3CEDC` | Garis input dan tombol sekunder |
| `slot-booked` | `#E3E8EF` | Slot terisi |
| `slot-prime` | `#F3E9C8` | Slot jam sibuk (prime time) |
| `status-paid` | `#1D4E89` | Lunas (papan jadwal) |
| `status-wait` | `#F2B544` | Menunggu bayar |
| `status-member` | `#8E7CC3` | Booking rutin |
| `status-blocked` | `#66768A` | Diblokir |
| `status-empty` | `#EDF1F6` | Kosong |

Warna permukaan lapangan (ilustrasi dan placeholder foto): hard court `#2C6FB7`, clay `#C2643A`, rumput sintetis `#3E8E5A`, indoor `#1E3A66`.

Warna jam sibuk dan status sengaja di luar skema biru supaya terbaca sebagai status, bukan dekorasi. Status di papan jadwal juga dibedakan lewat tingkat terang-gelap, tidak hanya hue.

## 3. Tipografi

| Peran | Font | Ukuran / berat |
|---|---|---|
| Judul hero (nama venue) | Plus Jakarta Sans | 72 / 48 / 36 px (desktop / tablet / HP), 800, line-height 1 |
| Judul bagian (h2) | Plus Jakarta Sans | 36 px / 800, letter-spacing −0.5 px |
| Judul kartu (h3) | Plus Jakarta Sans | 17 sampai 20 px / 700 |
| Angka besar (harga, total, KPI) | Plus Jakarta Sans | 22 sampai 34 px / 800 |
| Body | Inter | 14 sampai 16 px / 400 |
| Label & tombol | Inter | 13 sampai 15 px / 600 sampai 700 |
| Wordmark "Tennis" | Kanit Italic | 500 |

Google Fonts: `Plus Jakarta Sans` (500 sampai 800), `Inter` (400 sampai 600), `Kanit` (italic 500, 600). Bahasa halaman: `lang="id"`.

## 4. Bentuk dan jarak

- Radius: kartu besar 18 px, kartu kecil 14 sampai 16 px, tombol 10 px, input 10 px, chip 999 px (pil), slot 10 px.
- Lebar konten maksimal 1240 px, padding samping 32 px.
- Jarak antarbagian 64 px (vertikal), antarkartu 16 sampai 20 px.
- Target sentuh minimal 44 px untuk semua tombol, chip, slot, dan checkbox.

## 5. Komponen

| Komponen | Spesifikasi |
|---|---|
| Tombol utama | Latar `navy-900`, teks putih 700. Di latar gelap: latar `sky-300`, teks `navy-900` |
| Tombol sekunder | Latar putih, garis `border-strong`, teks `ink` 600 |
| Chip filter | Pil. Aktif: `navy-900` + teks putih. Tidak aktif: putih + garis |
| Kartu venue | Gambar 140 px (ilustrasi lapangan / foto) dengan label kecamatan dan jumlah foto. Isi: nama, jarak, jenis lapangan, parkir + jam buka (dengan ikon), chip fasilitas, slot kosong hari ini, harga mulai + tombol Lihat jadwal |
| Slot jam | Jam + harga. Kosong: putih, garis `#93A7C0`. Prime time: `slot-prime`. Dipilih: `navy-900` teks putih. Terisi: `slot-booked`, teks dicoret, tidak bisa diklik |
| Kartu info venue | Label kecil `muted` di atas, nilai 17 px tebal, keterangan 13 px |
| Galeri foto | Grid 2fr / 1fr / 1fr, dua baris 150 px. Foto utama memanjang 2 baris. Tiap foto punya label kategori. Tombol "Lihat N foto" |
| Ringkasan booking | Kartu di kanan: venue, lapangan, tanggal, jam, sewa lapangan, tambahan, data pemesan, metode bayar, total, tombol Bayar (abu-abu saat belum ada jam dipilih) |
| Ikon | SVG garis (stroke 2), tanpa emoji |

## 6. Layar

### 6.1 Beranda
1. Header: transparan di atas hero, berubah navy solid setelah scroll. Isi: logo, menu (Cari Lapangan, Cara Booking, Untuk Pemilik Lapangan), Masuk, Daftar
2. Hero Timed Cards Opening setinggi layar (detail di bagian 9): progress bar, foto venue unggulan, label kecamatan, nama venue, deskripsi + tombol "Lihat jadwal", nomor 01 / 05 + panah, deretan kartu venue berikutnya di kanan bawah, form cari (area, tanggal, jam) menempel di bawah hero
3. Panel "Masih kosong malam ini" tepat di bawah hero
4. Venue tenis di Semarang: chip kecamatan, filter permukaan / tipe / fasilitas / urutan, grid kartu venue
5. Cara booking: 4 langkah
6. Untuk pemilik lapangan: ajakan daftar venue + 4 manfaat
7. Footer

### 6.2 Halaman venue & booking (interaktif)
1. Header + langkah booking (Pilih jadwal › Data & bayar › E-tiket)
2. Info venue: breadcrumb, nama, alamat, galeri foto, 4 kartu info (jarak, parkir, jam buka, lapangan), fasilitas, aturan venue
3. Pilih jadwal: tanggal 7 hari, lapangan (nama + permukaan + indoor/outdoor), grid slot 06.00 sampai 21.00
4. Ringkasan booking di kanan

Aturan harga di prototipe: Sabtu dan Minggu seharian prime time, Senin sampai Jumat prime time mulai 16.00. Ganti tanggal atau lapangan mengosongkan jam yang dipilih.

### 6.3 Dashboard mitra venue
1. Menu samping: Jadwal hari ini, Semua booking, Lapangan & harga, Member, Pembayaran & pencairan, Promo & voucher, Laporan, Profil venue & foto
2. Judul + nama venue + tanggal, tombol Blokir slot dan + Booking walk-in
3. 4 KPI: booking hari ini, okupansi jam, pendapatan, menunggu pembayaran
4. Papan jadwal lapangan × jam dengan legenda status
5. Tabel check-in berikutnya

## 7. Responsif

- Halaman bersifat fluid, lebar desain 1440 px.
- Menu dan toolbar membungkus ke baris baru di layar sempit.
- Ringkasan booking dan menu samping dashboard turun ke bawah konten di HP.
- Papan jadwal dan tabel lebar bisa digeser horizontal di dalam kotaknya.

## 8. Konten dan placeholder

- Data di desain masih contoh: `[Venue A]` sampai `[Venue F]`, `[ALAMAT VENUE]`, `[NOMOR ADMIN]`, `@[AKUN]`, `[XX] venue mitra`, angka KPI dalam kurung siku, harga, jarak, dan kapasitas parkir.
- Foto venue masih placeholder bertanda `[Foto]`. Foto asli diunggah pemilik venue dari Profil venue & foto.
- Gaya tulisan: bahasa Indonesia santai dan langsung, kalimat pendek, tanpa emoji, tanpa klaim yang tidak bisa dibuktikan.

## 9. Gerak & animasi

Sumber: PRD.md bagian 7, diadaptasi dari pola "Timed Cards Opening" (Dribbble shot 11012652, Santiago Palarich). Kanvas desain saat ini masih memakai hero versi statis, belum versi Timed Cards Opening.

### 9.1 Token gerak

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `dur-fast` | 200 sampai 300 ms | Header berubah solid, bar bawah HP, fade halaman lain, chip |
| `dur-base` | 500 ms | Reveal judul bagian dan kartu saat scroll, label hero |
| `dur-slow` | 600 sampai 700 ms | Judul hero, geseran kartu hero |
| `dur-photo` | 800 sampai 1.000 ms | Crossfade foto hero, foto pertama saat masuk |
| `dur-slide` | 5.000 ms | Lama satu slide hero (progress bar linear) |
| `stagger` | 60 ms (kartu scroll), 80 ms (kartu hero) | Jeda antar elemen berurutan |
| `ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Semua gerak masuk dan geseran kartu |
| `ease-linear` | `linear` | Progress bar |
| `rise` | translateY 8 / 16 / 24 px | Jarak naik: halaman lain / label & tombol / judul & kartu |

Hanya `transform` dan `opacity` yang dianimasikan.

### 9.2 Hero Timed Cards Opening

- **Tinggi:** `100svh`, minimum 640 px di desktop.
- **Foto:** cover penuh. Lapisan gelap gradasi dari bawah (`#0B2545` 85% di bawah → 0% di tengah) agar teks putih lolos kontras AA.
- **Progress bar:** tinggi 3 px, warna `sky-300`, track putih 20%.
- **Label:** Inter 600, 14 px, huruf kapital berjarak 2 px, warna `muted-dark`.
- **Judul (nama venue):** Plus Jakarta Sans 800, 72 px desktop / 48 px tablet / 36 px HP, putih, line-height 1, maksimal 2 baris.
- **Deskripsi:** Inter 16 px, `muted-dark`, maks. 120 karakter. Tombol "Lihat jadwal" memakai tombol utama latar gelap (`sky-300`).
- **Nomor slide:** Plus Jakarta Sans 700, "01" besar putih + "/ 05" kecil `muted-dark`. Panah berupa tombol bulat 44 px dengan garis putih 40%.
- **Kartu:** 180 × 260 px di desktop, radius 14 px, foto + nama venue + kecamatan di bawah. Kartu aktif tidak ditampilkan di deretan, deretan dimulai dari venue berikutnya. Satu kartu terpotong di tepi kanan.
- **Form cari:** kartu `bg` radius 16 px, menempel di bawah hero, tidak ikut beranimasi saat slide berganti.
- **Tombol jeda:** kecil di samping panah, ikon pause/play.

**Urutan saat slide berganti (semua dari satu state):**
1. Progress bar kembali ke 0, lalu terisi linear selama `dur-slide`
2. Foto crossfade (`dur-photo`)
3. Label dan judul lama keluar ke atas sambil memudar, yang baru masuk dari bawah (`dur-slow`)
4. Nomor berganti
5. Kartu bergeser satu posisi (`dur-slow`, `ease-out`)

### 9.3 Animasi masuk beranda

| Waktu mulai | Elemen | Gerakan |
|---|---|---|
| 0 ms | Foto pertama | Fade + skala 1,06 → 1, 1.000 ms |
| 100 ms | Header | Fade + turun 12 px, 500 ms |
| 250 ms | Label | Fade + naik 16 px, 500 ms |
| 350 ms | Judul | Fade + naik 24 px, 600 ms |
| 500 ms | Deskripsi + tombol | Fade + naik 16 px, 500 ms |
| 550 ms | Kartu | Masuk dari kanan 40 px, jeda 80 ms, 600 ms |
| 650 ms | Form cari | Fade + naik 16 px, 500 ms |
| Setelah selesai | Progress bar | Auto-advance mulai |

Diputar sekali per sesi. Halaman venue dan dashboard cukup fade + naik 8 px, 300 ms.

### 9.4 Animasi scroll

- **Header:** transparan → `navy-900` solid + bayangan `0 2px 12px rgba(11,37,69,0.15)` setelah melewati 80% tinggi hero, `dur-fast`.
- **Hero saat di-scroll keluar:** opacity konten turun sampai 0,4. Tanpa parallax.
- **Reveal:** judul bagian, chip, kartu venue, kartu langkah, kartu info, dan kartu mitra masuk dengan fade + naik 24 px (`dur-base`) saat 15% elemen terlihat. Kartu dalam grid berurutan dengan jeda 60 ms, maksimal 6 kartu. Sekali saja, tidak diulang saat scroll balik.
- **Halaman venue:**
  - galeri foto masuk berurutan
  - ringkasan booking menempel (sticky, `top: 96px`) di desktop
  - di HP muncul bar bawah "Pilih jadwal · mulai Rp …" setelah tombol atas lewat dari layar
- **Tidak ada:** scroll-jacking, parallax, efek 3D, video latar.

### 9.5 Reduced motion

Dengan `prefers-reduced-motion: reduce`:
- auto-advance mati, tombol jeda menjadi tombol putar
- crossfade dan geseran kartu diganti pergantian seketika
- animasi masuk dan reveal scroll dimatikan, semua konten langsung tampil
- header tetap berubah solid, tetapi tanpa transisi
