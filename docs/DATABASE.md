# Dokumentasi Database LP Tennis

Basis data LP Tennis berjalan di **PostgreSQL 17 (Supabase)** pada schema `public` dengan fungsi pembantu internal di schema `private`.

## Prinsip Utama

- **Row Level Security (RLS)** aktif di seluruh 22 tabel `public`. Pengunjung anonim hanya dapat membaca data venue publik dan view `slot_availability` tanpa data pribadi pemesan.
- **Semua angka uang dan ketersediaan slot dihitung di database/server** melalui fungsi RPC (`create_booking`, `confirm_booking`, `mark_paid`, `admin_pencairan`, dll.), bukan dari browser.
- **Zona waktu:** aturan hari dan jam operasional memakai **WIB (`Asia/Jakarta`)**, sedangkan seluruh timestamp disimpan dalam **UTC**.
- **Anti booking ganda:** tabel `booking_slots` memiliki kunci unik `(court_id, tanggal, jam)`, sehingga dua pemesanan bersamaan pada slot yang sama hanya meloloskan satu transaksi.
- **Fasilitas venue:** disimpan langsung di kolom `venues.fasilitas` (`text[]`) dengan constraint `CHECK` terhadap 10 slug resmi (`kantin`, `kursi-tunggu`, `lampu-malam`, `musala`, `parkir-mobil`, `parkir-motor`, `pelatih`, `sewa-raket`, `shower`, `toilet-ruang-ganti`) serta index **GIN** (`venues_fasilitas_gin_idx`) untuk filter cepat.

---

## Daftar Tabel dan View (22 Tabel + 2 View)

### 1. Venue

| Nama | Jenis | Fungsi |
|---|---|---|
| `venues` | Tabel | Menyimpan data utama setiap venue tenis: nama, alamat, lokasi peta, jam buka/tutup, kapasitas parkir, aturan, status kemitraan, skema biaya, serta array `fasilitas`. |
| `venue_contacts` | Tabel | Menyimpan nomor kontak resmi dan nomor WhatsApp booking per venue secara terpisah agar hanya tampil ke publik setelah diverifikasi admin. |
| `venue_photos` | Tabel | Menyimpan daftar foto galeri venue di Supabase Storage (`venue-photos`) lengkap dengan kategori, urutan tampilan, dan kredit sumber. |
| `courts` | Tabel | Menyimpan daftar lapangan yang dimiliki setiap venue beserta jenis permukaan (hard court, clay, rumput sintetis), status indoor/outdoor, dan lampu malam. |
| `price_rules` | Tabel | Menyimpan tarif sewa per jam untuk tiap lapangan berdasarkan tipe hari (hari kerja atau akhir pekan) dan jam prime time. |
| `addons` | Tabel | Menyimpan item tambahan berbayar yang ditawarkan venue, seperti sewa raket, bola tenis, atau minuman. |

### 2. Booking

| Nama | Jenis | Fungsi |
|---|---|---|
| `bookings` | Tabel | Menyimpan setiap transaksi booking beserta kode unik (`LPT-XXXXX`), status alur WhatsApp (`menunggu_konfirmasi` sampai `lunas`/`selesai`/`batal`/`hangus`), batas penahanan jam, dan total biaya. |
| `booking_slots` | Tabel | Menyimpan jam-jam yang sedang ditahan atau sudah lunas per lapangan dan tanggal dengan kunci unik untuk mencegah bentrok jadwal. Barisnya dilepas saat booking batal, ditolak, atau hangus. |
| `booking_addons` | Tabel | Menyimpan rincian item tambahan beserta jumlah dan harga satuan yang ikut dipesan dalam sebuah booking. |
| `slot_blocks` | Tabel | Menyimpan jam yang diblokir manual oleh mitra atau admin (misalnya untuk perawatan lapangan, turnamen, atau acara internal). |
| `payments` | Tabel | Menyimpan catatan pembayaran manual (QRIS, transfer, tunai, atau lainnya) yang dicatat admin atau mitra saat menandai booking lunas. |
| `refunds` | Tabel | Menyimpan catatan pengembalian dana untuk booking lunas yang dibatalkan, lengkap dengan jumlah, alasan, dan status prosesnya. |
| `payouts` | Tabel | Menyimpan rekap pencairan dana pendapatan booking online non-tunai dari LP Tennis ke masing-masing venue per periode bulanan. |
| `slot_availability` | View | Menampilkan status ketersediaan slot per lapangan mulai hari ini (`ditahan`, `terisi`, atau `diblokir`) untuk halaman publik tanpa membuka data pribadi pemesan. |

### 3. Pemesan & Akun

| Nama | Jenis | Fungsi |
|---|---|---|
| `customers` | Tabel | Menyimpan identitas pemesan berdasarkan nomor WhatsApp unik (`62...`), nama, email opsional, persetujuan privasi, serta tautan ke akun pemain bila ada. |
| `profiles` | Tabel | Menyimpan profil pengguna yang terhubung ke `auth.users`: nama tampilan, peran (`pemain`, `mitra`, `admin`, `pemantau`), dan status aktif. |
| `venue_members` | Tabel | Menghubungkan akun pengguna berperan `mitra` dengan satu atau lebih venue yang boleh mereka kelola di Dashboard Mitra. |
| `wa_verifikasi` | Tabel | Menyimpan kode verifikasi 6 digit sementara (berlaku 10 menit) untuk membuktikan kepemilikan nomor WhatsApp saat pemain menautkan riwayat booking tamunya ke akun. |
| `customer_stats` | View | Menghitung rekap jumlah booking, total belanja, serta tanggal booking pertama dan terakhir untuk setiap pemesan pada panel admin. |

### 4. Admin & Rekap

| Nama | Jenis | Fungsi |
|---|---|---|
| `venue_applications` | Tabel | Menyimpan pengajuan pendaftaran venue baru dari pemilik lapangan sebelum ditinjau, disetujui (menjadi venue draf), atau ditolak oleh admin. |
| `analytics_events` | Tabel | Menyimpan catatan peristiwa kunjungan dan interaksi pengunjung anonim (`page_view`, `venue_view`, corong booking, dll.) tanpa menyimpan alamat IP; dibersihkan otomatis setelah 13 bulan. |
| `daily_stats` | Tabel | Menyimpan ringkasan metrik kunjungan dan booking harian per venue, sumber, dan perangkat yang disegarkan tiap jam agar rekap admin tampil cepat. |
| `admin_audit_log` | Tabel | Menyimpan jejak audit otomatis (via trigger) dan manual (akses kontak penuh, ekspor data pribadi, penghapusan data) untuk akuntabilitas operasional. |
| `settings` | Tabel | Menyimpan konfigurasi global sistem dalam format kunci-nilai (`jsonb`), seperti nomor WhatsApp admin, instruksi bayar, template pesan WhatsApp, dan batas waktu konfirmasi/bayar. |

---

## Diagram Relasi

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "memiliki profil"
    AUTH_USERS ||--o{ VENUE_MEMBERS : "mengelola"
    AUTH_USERS ||--o{ CUSTOMERS : "menautkan akun opsional"
    AUTH_USERS ||--o{ WA_VERIFIKASI : "meminta kode WA"
    AUTH_USERS ||--o{ ADMIN_AUDIT_LOG : "mencatat aksi"
    AUTH_USERS ||--o{ SETTINGS : "mengubah pengaturan"

    VENUES ||--o| VENUE_CONTACTS : "punya kontak"
    VENUES ||--o{ VENUE_PHOTOS : "punya foto"
    VENUES ||--o{ COURTS : "punya lapangan"
    VENUES ||--o{ ADDONS : "punya tambahan"
    VENUES ||--o{ VENUE_MEMBERS : "dikelola mitra"
    VENUES ||--o{ VENUE_APPLICATIONS : "hasil persetujuan"
    VENUES ||--o{ BOOKINGS : "menerima booking"
    VENUES ||--o{ PAYOUTS : "menerima pencairan"
    VENUES ||--o{ ANALYTICS_EVENTS : "dilihat pengunjung"
    VENUES ||--o{ DAILY_STATS : "diringkas harian"

    COURTS ||--o{ PRICE_RULES : "punya tarif"
    COURTS ||--o{ SLOT_BLOCKS : "diblokir"
    COURTS ||--o{ BOOKINGS : "dipesan"

    CUSTOMERS ||--o{ BOOKINGS : "membuat booking"
    CUSTOMERS ||--o{ ANALYTICS_EVENTS : "ditautkan sesi"

    BOOKINGS ||--o{ BOOKING_SLOTS : "mengunci jam"
    BOOKINGS ||--o{ BOOKING_ADDONS : "memesan tambahan"
    BOOKINGS ||--o{ PAYMENTS : "dibayar"
    BOOKINGS ||--o{ REFUNDS : "direfund"

    ADDONS ||--o{ BOOKING_ADDONS : "dipilih pada"
```
