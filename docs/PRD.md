# PRD: LP Tennis

Website booking lapangan tenis se-Kota Semarang

| | |
|---|---|
| Versi | 0.3 (draft) |
| Tanggal | 4 Desember 2026 |
| Pemilik produk | Ihsan, komunitas Lautan Pasir (LP) |
| Desain | Kanvas "Website Booking Lapangan Tenis": https://claude.ai/artifact/HP945VXBno1ZzAs3eKiXRE |
| Dokumen terkait | DESIGN.md · referensi animasi: "PRD Website Timed Cards Opening" (v1.0, 4 Des 2026) |

---

## 1. Latar belakang

Pemain tenis di Semarang masih harus menghubungi pengelola lapangan satu per satu lewat telepon atau WhatsApp untuk tahu jam yang kosong, harga, dan fasilitas. Informasi venue tersebar di Google Maps dan media sosial, sering tidak lengkap, dan ada laporan penipuan yang mengaku sebagai pengelola lapangan.

LP Tennis mengumpulkan venue tenis di Kota Semarang dalam satu website. Pemain bisa membandingkan venue, melihat jadwal kosong secara real-time, lalu booking dan membayar online. Pemilik venue mendapat dashboard untuk mengelola jadwal, harga, dan pembayaran.

### Riwayat keputusan

| Keputusan | Alasan |
|---|---|
| Awalnya booking badminton untuk satu GOR, lalu pindah ke tenis | Keputusan pemilik produk |
| Dari satu venue menjadi semua venue tenis di Semarang | Mempermudah orang yang ingin bermain tenis menemukan dan memesan lapangan |
| Nama produk: LP Tennis | LP = Lautan Pasir, nama komunitas. Di logo cukup "LP Tennis", kepanjangan tidak ditonjolkan |
| Fitur main bareng dihapus | Fokus ke fitur dasar: booking lapangan dan informasi lapangan |
| Tema warna biru, logo varian A | Dipilih pemilik produk (lihat DESIGN.md) |
| Versi tugas dibuat sebagai prototipe tanpa database, memakai data dummy (lihat 1.1) | Klien ingin sederhana. Yang dinilai adalah tampilan dan alur penggunaan, bukan backend |
| Hero beranda memakai pola Timed Cards Opening, ditambah animasi masuk dan animasi scroll | Memberi kesan pertama yang kuat dan memamerkan venue unggulan. Diadaptasi dari PRD referensi, hanya bagian pengalaman pengguna |

### 1.1 Mode prototipe (versi tugas)

Versi yang dikerjakan sekarang adalah **prototipe frontend tanpa database dan tanpa server**. Semua fitur di PRD ini tetap ditampilkan dan bisa dicoba, tetapi bagian yang butuh backend disimulasikan di browser:

| Di PRD lengkap | Di mode prototipe |
|---|---|
| PostgreSQL + model data (bagian 8) | File data dummy di `src/data/` + `localStorage` untuk perubahan, lewat satu lapisan `src/lib/store/` |
| Data venue nyata terverifikasi | 19 venue Semarang (nama, kecamatan, alamat, koordinat dari riset) dilengkapi harga, fasilitas, dan jadwal contoh. Semua ditandai "data contoh" |
| Login & peran | Akun demo (pemain, mitra, admin), sesi di `localStorage` |
| Anti booking ganda di database | Slot terisi dicek di browser. Ketersediaan dibuat deterministik + booking contoh |
| Payment gateway | Halaman bayar simulasi (QRIS/VA dummy), tanpa transaksi uang |
| E-tiket via WhatsApp/email | E-tiket + QR dibuat di browser, notifikasi berupa toast simulasi |
| Pencairan dana | Tabel dummy dari booking lunas |

Ketentuan mode prototipe:
- Bisa dijalankan dengan `npm run dev` tanpa `.env`, dan di-deploy sebagai situs statis.
- Ada banner "Prototipe tugas · harga, jadwal, dan foto adalah data contoh" dan tombol "Reset data demo".
- Nomor telepon asli venue tidak ditampilkan.
- Bagian 6 (anti booking ganda di database, keamanan pembayaran), 8, dan 9 berlaku untuk versi produksi nanti, bukan untuk prototipe ini.

Prompt perombakan: `PROMPT-MODE-DUMMY.md`.

## 2. Tujuan

1. Pemain bisa menemukan lapangan tenis kosong di Semarang dan menyelesaikan booking tanpa chat dengan admin.
2. Pemain mendapat informasi venue yang cukup untuk memutuskan datang: foto, jarak, parkir, fasilitas, jam buka, harga, aturan.
3. Pemilik venue bisa mengelola jadwal dan pembayaran dari satu dashboard, tanpa booking ganda.

### Di luar cakupan versi ini

- Main bareng / cari teman main / open play
- Direktori dan booking pelatih sebagai fitur terpisah (pelatih hanya muncul sebagai info fasilitas venue)
- Turnamen dan liga
- Aplikasi mobile native (website dibuat responsif)
- Kota selain Semarang

## 3. Pengguna

| Peran | Kebutuhan utama |
|---|---|
| Pemain | Cari venue terdekat, lihat jam kosong, booking dan bayar cepat, dapat bukti booking |
| Pemilik / pengelola venue (mitra) | Jadwal terisi, tidak ada booking ganda, uang masuk jelas, tetap bisa melayani walk-in |
| Admin LP Tennis | Verifikasi venue dan kontak resmi, pantau transaksi, tangani komplain dan refund |

## 4. Fitur

Prioritas: **P0** wajib untuk peluncuran, **P1** segera setelahnya, **P2** nanti.

### 4.1 Pemain

| ID | Fitur | Prioritas | Keterangan |
|---|---|---|---|
| F-01 | Pencarian venue | P0 | Input area/kecamatan, tanggal, jam. Hasil berupa daftar venue |
| F-02 | Filter dan urutan | P0 | Filter: kecamatan, permukaan (hard court, clay, rumput sintetis), indoor/outdoor, fasilitas (parkir mobil, shower, lampu malam, sewa raket). Urutan: terdekat, harga terendah, slot kosong terbanyak |
| F-03 | Kartu venue | P0 | Foto + jumlah foto, kecamatan, jarak dari pengguna, jumlah & jenis lapangan, info parkir, jam buka, 2 sampai 3 fasilitas utama, slot kosong hari ini, harga mulai per jam |
| F-04 | "Masih kosong malam ini" | P1 | Panel di beranda: venue terdekat dengan jam kosong berikutnya, bisa langsung diklik |
| F-05 | Halaman detail venue | P0 | Lihat bagian 4.4 |
| F-06 | Pilih jadwal | P0 | Pilih tanggal (7 hari ke depan), lapangan, satu atau beberapa jam. Status slot: kosong, dipilih, terisi, prime time |
| F-07 | Harga otomatis | P0 | Harga per jam per lapangan, beda off-peak dan prime time. Total dihitung langsung saat slot dan tambahan dipilih |
| F-08 | Tambahan (add-on) | P1 | Sewa raket, bola tenis, air mineral, sesuai yang disediakan venue |
| F-09 | Checkout | P0 | Nama, nomor WhatsApp, metode bayar (QRIS, e-wallet, transfer VA) |
| F-10 | Kunci slot sementara | P0 | Slot ditahan 15 menit selama pembayaran, lalu dilepas jika tidak dibayar |
| F-11 | E-tiket | P0 | Kode booking + QR dikirim ke WhatsApp dan email, discan di venue |
| F-12 | Akun pemain | P1 | Satu akun untuk semua venue, riwayat booking gabungan |
| F-13 | Reschedule & pembatalan | P1 | Reschedule paling lambat 24 jam sebelum jadwal. Refund mengikuti kebijakan tiap venue |
| F-14 | Booking rutin mingguan | P1 | Pesan jam yang sama setiap minggu |
| F-15 | Pengingat | P1 | H-1 dan 1 jam sebelum main |
| F-16 | Ulasan & rating | P2 | Hanya dari pemain yang sudah booking dan check-in |

### 4.2 Mitra venue (Dashboard Mitra)

| ID | Fitur | Prioritas | Keterangan |
|---|---|---|---|
| M-01 | Papan jadwal hari ini | P0 | Grid lapangan × jam. Status: lunas, menunggu bayar, booking rutin, diblokir, kosong |
| M-02 | Ringkasan harian | P1 | Jumlah booking, okupansi jam, pendapatan, booking menunggu pembayaran |
| M-03 | Booking walk-in | P0 | Pengelola memasukkan booking dari telepon/datang langsung, supaya jadwal online tidak bentrok |
| M-04 | Blokir slot | P0 | Untuk perawatan, turnamen, atau acara internal |
| M-05 | Check-in | P0 | Daftar check-in berikutnya, scan QR atau tombol check-in |
| M-06 | Lapangan & harga | P0 | Atur lapangan, permukaan, indoor/outdoor, jam buka, harga off-peak dan prime time |
| M-07 | Profil venue & foto | P0 | Alamat, titik peta, parkir, fasilitas, aturan venue, unggah foto |
| M-08 | Pembayaran & pencairan | P0 | Riwayat transaksi, status pencairan dana ke rekening venue |
| M-09 | Promo & voucher | P2 | Diskon jam sepi |
| M-10 | Laporan | P1 | Pendapatan, okupansi per jam, jam paling ramai |

### 4.3 Admin LP Tennis

| ID | Fitur | Prioritas |
|---|---|---|
| A-01 | Pendaftaran dan verifikasi venue mitra, termasuk verifikasi kontak resmi | P0 |
| A-02 | Daftar venue "info saja" (belum mitra) dengan tombol WhatsApp ke pengelola | P1 |
| A-03 | Pantau transaksi, refund, dan komplain | P0 |
| A-04 | Atur komisi atau biaya langganan per venue | P1 |
| A-05 | Pilih 4 sampai 6 venue unggulan dan urutannya untuk hero beranda | P0 |

### 4.4 Isi halaman detail venue

1. Breadcrumb: Semarang › Kecamatan › Nama venue
2. Nama venue, alamat, tombol Bagikan dan Pilih jadwal
3. Galeri foto: 1 foto utama + 4 foto kecil, tombol "Lihat semua foto". Foto minimal: lapangan per jenis, area parkir, ruang ganti
4. Kartu info:
   - Jarak dari lokasi pengguna + perkiraan waktu motor/mobil + petunjuk arah
   - Parkir: kapasitas mobil & motor, berbayar/gratis, lokasi
   - Jam buka + jam lampu menyala
   - Jumlah dan jenis lapangan
5. Daftar fasilitas (toilet & ruang ganti, shower, musala, kantin, sewa raket & bola, lampu malam, kursi tunggu, pelatih)
6. Aturan venue (sepatu tenis, datang lebih awal untuk scan QR, batas reschedule)
7. Pilih jadwal (F-06 sampai F-10) dengan ringkasan booking di samping

## 5. Alur utama

**Pemain booking**
1. Beranda → isi area, tanggal, jam → Cari Lapangan
2. Daftar venue → filter → Lihat jadwal
3. Halaman venue → baca info → pilih tanggal, lapangan, jam
4. Pilih tambahan → isi nama & WhatsApp → pilih metode bayar → Bayar
5. Slot dikunci 15 menit → pembayaran berhasil → e-tiket QR terkirim
6. Datang ke venue → scan QR → main

**Mitra mengelola hari**
1. Buka Dashboard Mitra → lihat papan jadwal
2. Masukkan walk-in atau blokir slot bila perlu
3. Check-in pemain yang datang
4. Cek pembayaran dan pencairan

## 6. Kebutuhan non-fungsional

- **Tanpa booking ganda.** Pemesanan slot harus atomik (transaksi database / row lock). Slot yang sedang dikunci tidak bisa dipilih orang lain.
- **Real-time.** Status slot diperbarui tanpa muat ulang halaman (WebSocket atau polling singkat).
- **Responsif.** Semua halaman bisa dipakai di layar HP.
- **Aksesibilitas.** Kontras teks minimal 4.5:1, target sentuh minimal 44 px, semua kontrol bisa diakses dengan keyboard.
- **Keamanan.** Kontak venue yang tampil hanya kontak yang sudah diverifikasi admin. Data pembayaran tidak disimpan di server LP Tennis.
- **Zona waktu.** WIB (Asia/Jakarta).

## 7. Pengalaman pengguna: animasi masuk dan animasi scroll

Bagian ini diadaptasi dari "PRD Website Timed Cards Opening" (referensi: Dribbble shot 11012652 oleh Santiago Palarich). Yang diambil hanya pola pengalaman pengguna: hero yang berganti sendiri, animasi saat halaman dibuka, dan animasi saat scroll. Sistem booking, akun, dan dashboard tetap mengikuti bagian lain PRD ini.

Semua angka durasi di bawah adalah titik awal untuk prototipe, bukan angka dari referensi. Boleh disesuaikan setelah dicoba.

### 7.1 Hero beranda: Timed Cards Opening

Hero setinggi layar menampilkan **4 sampai 6 venue unggulan** yang berganti sendiri. Dalam satu gerakan yang sinkron, foto latar, label, judul, nomor slide, progress bar, dan deretan kartu berubah bersamaan. Hero berfungsi sebagai etalase venue, sedangkan pencarian tetap terlihat tanpa scroll.

**Komponen hero**

| No | Komponen | Isi untuk LP Tennis | Saat slide berganti |
|---|---|---|---|
| 1 | Progress bar | Garis tipis di paling atas hero, warna `sky-300` | Kosong lagi, terisi linear selama durasi slide |
| 2 | Header | Logo LP Tennis kiri, menu kanan, transparan di atas foto | Tetap |
| 3 | Foto latar | Foto lapangan venue, lapisan gelap di bagian bawah agar teks putih terbaca | Crossfade ke foto berikutnya |
| 4 | Label | Kecamatan, contoh "Banyumanik, Semarang" | Keluar, label baru masuk dari bawah |
| 5 | Judul | Nama venue, besar, putih | Keluar, judul baru masuk dari bawah |
| 6 | Deskripsi + tombol | Satu baris: jumlah lapangan, permukaan, indoor/outdoor, harga mulai. Tombol "Lihat jadwal" | Berganti bersama judul |
| 7 | Nomor + panah | "01 / 05", panah sebelum dan sesudah | Nomor berubah, panah selalu bisa diklik |
| 8 | Deretan kartu | Kartu venue berikutnya di kanan bawah: foto, nama, kecamatan. Satu kartu terpotong di tepi kanan sebagai isyarat masih ada lanjutan | Bergeser satu posisi |
| 9 | Form cari | Area, tanggal, jam, tombol Cari Lapangan, menempel di bagian bawah hero | Tetap, tidak ikut bergerak |

Komponen 9 adalah tambahan LP Tennis. PRD referensi menyebut hero seperti ini kurang cocok untuk halaman yang tugas utamanya mengisi formulir, jadi form cari diletakkan di bagian bawah hero yang tidak ikut beranimasi. Panel "Masih kosong malam ini" pindah ke bawah hero.

**Model konten slide** (diambil dari data venue, bukan ditulis manual di markup)

| Field | Sumber di LP Tennis | Aturan |
|---|---|---|
| `label` | `venues.kecamatan` + ", Semarang" | Maks. sekitar 30 karakter |
| `title` | `venues.nama` | 1 sampai 3 kata utama, tetap terbaca di HP |
| `description` | Jumlah lapangan, permukaan, harga mulai | Maks. 120 karakter, boleh disembunyikan di HP |
| `imageHero` | `venue_photos` kategori lapangan, foto lanskap | WebP/AVIF ± 300 KB + JPEG cadangan, wajib teks alt |
| `imageCard` | Foto yang sama atau foto potret | Titik fokus boleh beda |
| `ctaLabel` + `ctaUrl` | "Lihat jadwal" → `/venue/{slug}` | Satu aksi per slide |

Venue unggulan dipilih admin (kolom baru `venues.unggulan` dan `venues.urutan_unggulan`). Hanya venue mitra terverifikasi yang punya foto asli yang boleh tampil di hero.

**Spesifikasi gerakan hero**

| Parameter | Nilai awal | Catatan |
|---|---|---|
| Durasi satu slide | 5 detik | Rentang nyaman 4 sampai 6 detik |
| Crossfade foto | 0,8 sampai 1 detik | Foto lama dan baru tumpang tindih, tidak ada kedip kosong |
| Animasi label + judul | 0,5 sampai 0,7 detik | Geser naik + memudar masuk, mulai bersamaan dengan crossfade |
| Geseran kartu | 0,6 sampai 0,8 detik | Easing ease-out cubic |
| Progress bar | Linear, sama dengan durasi slide | Harus selesai tepat saat slide berganti |
| Setelah interaksi manual | Timer dihitung ulang penuh | Satu durasi slide penuh sebelum auto-advance lagi |

**Aturan interaksi hero**
- Klik kartu langsung melompat ke slide kartu itu.
- Panah bergerak satu slide dan membungkus dari slide terakhir ke slide pertama, dan sebaliknya.
- Swipe kiri di HP untuk slide berikutnya, swipe kanan untuk sebelumnya. Tombol panah kiri/kanan keyboard juga mengganti slide.
- Auto-advance berhenti sementara saat pointer di atas hero (desktop), saat fokus keyboard ada di dalam hero (termasuk saat mengisi form cari), dan saat tab tidak aktif. Kembali ke tab tidak boleh melompati beberapa slide sekaligus.
- Foto slide berikutnya di-preload satu per satu, bukan semua sekaligus.
- Satu sumber timer untuk semua elemen. Foto, judul, nomor, kartu, dan progress bar digerakkan oleh satu state slide aktif, bukan beberapa timer terpisah.

### 7.2 Animasi masuk (saat halaman pertama dibuka)

Urutan animasi saat beranda dibuka. Total maksimal sekitar 1,2 detik, dan pengunjung sudah bisa berinteraksi sejak awal.

| Urutan | Elemen | Gerakan | Mulai | Durasi |
|---|---|---|---|---|
| 1 | Foto slide pertama | Memudar masuk + skala 1,06 → 1 | 0 ms | 1.000 ms |
| 2 | Header | Memudar + turun 12 px | 100 ms | 500 ms |
| 3 | Label | Memudar + naik 16 px | 250 ms | 500 ms |
| 4 | Judul | Memudar + naik 24 px | 350 ms | 600 ms |
| 5 | Deskripsi + tombol | Memudar + naik 16 px | 500 ms | 500 ms |
| 6 | Kartu | Masuk dari kanan 40 px, berurutan tiap 80 ms | 550 ms | 600 ms |
| 7 | Form cari | Memudar + naik 16 px | 650 ms | 500 ms |
| 8 | Progress bar | Mulai terisi, auto-advance mulai | Setelah urutan 1 sampai 7 selesai | Durasi slide |

- Slide pertama tampil segera tanpa menunggu foto lain dimuat.
- Animasi masuk lengkap hanya diputar sekali per sesi. Kunjungan berikutnya dalam sesi yang sama langsung tampil, cukup crossfade foto.
- Halaman lain (halaman venue, dashboard) cukup memakai fade + naik 8 px selama 300 ms pada konten utama.

### 7.3 Animasi scroll

| Elemen | Gerakan | Pemicu | Detail |
|---|---|---|---|
| Header | Transparan → latar navy solid + bayangan tipis | Scroll melewati 80% tinggi hero | Transisi 250 ms. Header tetap menempel di atas |
| Konten hero | Opacity turun perlahan sampai 0,4 | Saat hero di-scroll keluar layar | Hanya opacity, tanpa parallax |
| Judul tiap bagian | Memudar + naik 24 px | 15% bagian masuk layar | 500 ms, sekali saja |
| Kartu venue, kartu langkah, kartu info | Memudar + naik 24 px, berurutan | 15% grid masuk layar | 500 ms, jeda antar kartu 60 ms, maksimal 6 kartu yang diberi jeda |
| Chip dan filter | Memudar masuk | Bersama judul bagian | 300 ms |
| Galeri foto halaman venue | Foto utama memudar, foto kecil menyusul berurutan | Saat halaman dibuka | 400 ms, jeda 60 ms |
| Ringkasan booking (halaman venue) | Menempel (sticky) di kanan saat scroll di desktop | Scroll di area jadwal | Tanpa animasi, hanya posisi |
| Tombol "Pilih jadwal" | Muncul sebagai bar bawah di HP | Saat tombol di atas sudah lewat dari layar | Geser naik 200 ms |

Aturan animasi scroll:
- Elemen yang sudah muncul tidak dianimasikan ulang saat di-scroll balik.
- Tidak ada scroll-jacking: kecepatan dan arah scroll tetap dikendalikan pengunjung.
- Tidak ada parallax, efek 3D, atau video latar di versi ini.

### 7.4 Kebutuhan UX

| ID | Kebutuhan | Prioritas |
|---|---|---|
| UX-01 | Hero menampilkan slide pertama segera, tanpa menunggu semua foto | P0 |
| UX-02 | Slide berganti otomatis, berurutan, dan membungkus ke slide pertama | P0 |
| UX-03 | Foto, label, judul, nomor, progress bar, dan kartu selalu berubah bersamaan | P0 |
| UX-04 | Panah, klik kartu, swipe, dan keyboard bisa mengganti slide | P0 |
| UX-05 | Auto-advance berhenti saat hover, fokus di dalam hero, dan tab tidak aktif | P0 |
| UX-06 | Isi dan urutan slide diambil dari data venue unggulan, tanpa mengubah kode | P0 |
| UX-07 | Form cari selalu terlihat dan bisa dipakai di hero | P0 |
| UX-08 | Di HP, kartu tampil sebagai strip menyamping di bawah judul, bisa digeser dan diklik | P0 |
| UX-09 | Animasi masuk sesuai 7.2, diputar sekali per sesi | P1 |
| UX-10 | Animasi scroll sesuai 7.3 | P1 |
| UX-11 | Durasi slide bisa diatur, termasuk mematikan auto-advance | P2 |

### 7.5 Responsif, performa, dan aksesibilitas animasi

- **Desktop (≥ 1024 px):** susunan penuh, kartu di kanan bawah.
- **Tablet (640 sampai 1023 px):** judul diperkecil proporsional, kartu lebih kecil tetap di kanan bawah.
- **HP (< 640 px):** judul di kiri bawah, strip kartu menyamping di bawahnya, form cari di bawah hero. Deskripsi boleh disembunyikan. Tinggi hero mengikuti tinggi layar yang terlihat (`100svh`), bukan tinggi penuh yang tertutup bilah alamat. Tidak ada scroll menyamping di halaman.
- **Performa:** animasi hanya memakai `transform` dan `opacity`. Animasi scroll memakai IntersectionObserver, bukan event scroll per piksel. Foto pertama dimuat sebagai prioritas. Target hero interaktif < 2,5 detik di 4G, tanpa geseran layout saat slide berganti.
- **Aksesibilitas:**
  - Pengguna dengan `prefers-reduced-motion` tidak mendapat auto-advance, animasi masuk, maupun animasi scroll. Crossfade diganti pergantian seketika, dan semua slide tetap bisa dijangkau manual.
  - Hero punya tombol jeda yang terlihat.
  - Semua kontrol bisa dipakai dengan keyboard dan punya penanda fokus.
  - Setiap foto punya teks alt yang menyebut nama venue.
  - Teks di atas foto memenuhi kontras WCAG AA dengan bantuan lapisan gelap.
  - Pergantian slide otomatis tidak dibacakan pembaca layar. Pergantian manual diumumkan dengan sopan (`aria-live="polite"`).

### 7.6 Teknologi animasi

Timer, class aktif, dan transisi CSS sudah cukup. Kalau frontend memakai React/Next.js, slide aktif dikelola sebagai satu state lalu diturunkan ke foto, judul, progress bar, dan kartu. GSAP atau library animasi lain hanya ditambahkan kalau nanti ada urutan animasi yang lebih rumit. Hindari library carousel yang mengunci susunan kartu, karena kartu yang terpotong di tepi adalah ciri pola ini.

### 7.7 Kriteria penerimaan

- Setelah 3 putaran penuh, urutan slide tetap benar dan semua elemen tetap sinkron.
- Klik setiap kartu membuka slide yang tepat, dan timer mulai lagi dari penuh.
- Progress bar selalu selesai tepat saat slide berganti, termasuk setelah interaksi manual.
- Slide tidak berganti sendiri saat hover, saat mengisi form cari, atau saat tab dipindah.
- Di lebar 360, 768, dan 1440 px tidak ada teks terpotong, kartu yang menutupi judul, atau scroll menyamping.
- Dengan reduced motion aktif, tidak ada gerakan otomatis dan semua konten tetap terlihat.
- Mengubah venue unggulan atau urutannya dari dashboard admin langsung mengubah hero.

## 8. Model data (draft)

| Tabel | Kolom utama |
|---|---|
| `venues` | id, nama, slug, kecamatan, alamat, lat, lng, jam_buka, jam_tutup, jam_lampu, parkir_mobil, parkir_motor, parkir_catatan, aturan, kontak_resmi, status (mitra / info_saja / instansi), terverifikasi, unggulan, urutan_unggulan |
| `venue_photos` | id, venue_id, url, kategori (lapangan / parkir / ruang_ganti / lainnya), urutan |
| `facilities` | id, nama |
| `venue_facilities` | venue_id, facility_id |
| `courts` | id, venue_id, nama, permukaan, indoor, lampu |
| `price_rules` | id, court_id, hari (weekday / weekend), jam_mulai, jam_selesai, harga_per_jam |
| `addons` | id, venue_id, nama, harga |
| `users` | id, nama, no_wa, email, peran (pemain / mitra / admin) |
| `bookings` | id, kode, user_id, venue_id, court_id, tanggal, status (dikunci / menunggu_bayar / lunas / batal / selesai), total, dikunci_sampai, sumber (online / walk_in), rutin_id |
| `booking_slots` | booking_id, court_id, tanggal, jam. Unique (court_id, tanggal, jam) untuk mencegah booking ganda |
| `booking_addons` | booking_id, addon_id, qty |
| `slot_blocks` | id, court_id, tanggal, jam_mulai, jam_selesai, alasan |
| `payments` | id, booking_id, metode, status, gateway_ref, dibayar_pada |
| `payouts` | id, venue_id, periode, jumlah, status |
| `reviews` (P2) | id, booking_id, rating, komentar |

## 9. Integrasi dan pembayaran

- **Venue tanpa sistem booking:** memakai Dashboard Mitra LP Tennis.
- **Venue yang sudah memakai aplikasi lain** (contoh: Metro Sports memakai Laparaga): perlu integrasi jadwal (API atau sinkronisasi kalender), atau ditampilkan sebagai "info saja" dulu.
- **Venue yang belum bergabung:** ditampilkan sebagai "info saja" dengan tombol WhatsApp ke kontak resmi.
- **Pembayaran:** payment gateway yang mendukung sub-akun / split payment, supaya dana masuk ke rekening venue dan komisi LP Tennis dipotong otomatis. Metode: QRIS, e-wallet, virtual account.
- **Model bisnis** (belum diputuskan): komisi per booking, langganan bulanan untuk venue, atau gratis di awal untuk menarik mitra.

## 10. Data awal venue

Hasil pencarian Google Maps, 4 Desember 2026. **Belum terverifikasi.** Jumlah lapangan, harga, dan kontak harus dikonfirmasi langsung ke pengelola sebelum ditayangkan.

**Prioritas 1: sudah disewakan untuk umum**

| Venue | Kecamatan | Catatan |
|---|---|---|
| OnoSant | Gayamsari | Indoor, outdoor, dan clay. Ulasan menyebut 6 lapangan, ada kelas pelatih |
| Unity Sports Center | Candisari | 3 lapangan indoor di lantai 2 |
| UTC Tennis Court Indoor | Gajahmungkur | Indoor, booking lewat WhatsApp reservasi hotel |
| Cross Court Tennis & Pickleball | Banyumanik | 1 lapangan tenis indoor. Ulasan menyebut sekitar Rp150 rb/jam |
| GOR Indoor Pamularsih | Semarang Barat | Indoor, 2 lapangan tenis |
| JJTC Bukitsari Tennis Park | Banyumanik | Indoor dan outdoor, banyak lapangan |
| Metro Sports | Semarang Utara | Tenis indoor ber-AC, sudah memakai aplikasi Laparaga |
| Srondol Bumi Indah Tennis Court | Banyumanik | Buka 06.00–22.00 |

**Prioritas 2: lapangan umum / komunitas**

| Venue | Kecamatan |
|---|---|
| Lapangan Tenis Gajahmungkur | Gajahmungkur |
| Lapangan Tenis BNI Kelud | Gajahmungkur |
| Lapangan Tenis Tambora (2 outdoor) | Candisari |
| Lapangan Tenis Gayamsari | Gayamsari |
| Lapangan Tennis Jagalan | Semarang Tengah |
| Lapangan Tenis Graha Mukti | Pedurungan |
| Lapangan Tenis Gusti Putri | Pedurungan |
| Lapangan Tenis Taman Setiabudi | Banyumanik |

**Milik instansi, perlu pendekatan berbeda**

| Venue | Kecamatan | Catatan |
|---|---|---|
| Lapangan Tenis Jatidiri | Gajahmungkur | Kompleks stadion |
| UNDIP Tennis Court | Tembalang | Bukan untuk umum, izin satpam |
| Lapangan Tenis RSJ Gondo Amino | Pedurungan | Outdoor |
| Lakers BSB City | Mijen | Kompleks olahraga & restoran, cek apakah tenis disewakan |

**Hanya dari direktori web (idalamat.com), belum terverifikasi:** Lapangan Tenis LPMP (Srondol Kulon), Polines (Jl. Prof. H. Soedarto), Wisma PTA (Jl. Kyai Mojo, Srondol), Ksatrian (kode pos 50254).

**Data yang dikumpulkan per venue saat survei:** nama resmi, kecamatan, alamat & titik peta, jumlah lapangan, permukaan, indoor/outdoor, jam buka, harga off-peak & prime time, parkir, fasilitas, aturan, foto, kontak resmi, status (mitra / info saja / instansi).

## 11. Risiko

| Risiko | Mitigasi |
|---|---|
| Booking ganda karena walk-in tidak dicatat | Walk-in wajib lewat dashboard, constraint unik di `booking_slots` |
| Kontak palsu / penipuan (ulasan Google UNDIP dan Lapangan Gajahmungkur menyebut kasus ini) | Hanya tampilkan kontak terverifikasi, pembayaran selalu lewat LP Tennis |
| Venue enggan bergabung | Mulai gratis, tampilkan sebagai "info saja", dekati lewat jaringan komunitas LP |
| Data venue cepat usang | Pemilik venue mengelola profil sendiri, admin cek berkala |

## 12. Metrik keberhasilan

- Jumlah venue mitra aktif
- Jumlah booking online per minggu
- Persentase booking yang selesai bayar (dari slot yang dikunci)
- Okupansi jam di venue mitra
- Jumlah booking ganda (target 0)

## 13. Tahapan

1. **Survei data venue.** Kunjungi dan verifikasi venue prioritas 1.
2. **MVP (P0).** Pencarian, detail venue, booking, pembayaran, e-tiket, Dashboard Mitra dasar, hero Timed Cards Opening (UX-01 sampai UX-08). Uji dengan 2 sampai 3 venue mitra.
   - Urutan kerja hero: kerangka statis → gerakan sinkron → kontrol (panah, kartu, swipe, keyboard, pause, preload) → rapikan (foto final, uji performa dan aksesibilitas).
3. **P1.** Animasi masuk dan animasi scroll (UX-09, UX-10), akun pemain, reschedule, booking rutin, pengingat, laporan, venue "info saja".
4. **P2.** Ulasan, promo, integrasi dengan aplikasi booking lain.

## 14. Pertanyaan terbuka

- Model bisnis: komisi, langganan, atau gratis di awal?
- Payment gateway mana yang dipakai?
- Kebijakan refund: seragam untuk semua venue atau diatur tiap venue?
- Apakah pemain wajib membuat akun, atau boleh booking sebagai tamu dengan nomor WhatsApp?
- Venue mana yang jadi slide hero pertama, dan siapa yang menyiapkan foto lanskap berkualitas untuk hero (pemilik venue, atau difoto tim LP)?
- Label hero memakai bahasa Indonesia ("Banyumanik, Semarang") atau campuran seperti referensi?
