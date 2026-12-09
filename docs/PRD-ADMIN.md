# PRD: Website Admin LP Tennis

Panel admin untuk mengelola LP Tennis dan merekap pengunjung serta pemesan

| | |
|---|---|
| Versi | 0.1 (draft) |
| Tanggal | 9 Desember 2026 |
| Pemilik produk | Ihsan, komunitas Lautan Pasir (LP) |
| Dokumen terkait | PRD.md (v0.4) · DESIGN-ADMIN.md · DESIGN.md · PROMPT-SUPABASE.md |

---

## 1. Ringkasan

Website admin adalah bagian tertutup dari LP Tennis, hanya untuk pengurus LP Tennis. Ada dua fungsi utama:

1. **Rekap**: mengetahui berapa banyak orang yang berkunjung, dari mana mereka datang, venue apa yang paling dilihat, dan berapa yang akhirnya booking.
2. **Kelola**: mengatur venue, pengajuan venue baru, booking, pembayaran, refund, dan akun mitra.

Admin berjalan di aplikasi Next.js yang sama dengan website publik, di alamat `/admin`, dengan tampilan dan menu sendiri (lihat DESIGN-ADMIN.md). Datanya dari Supabase.

## 2. Tujuan

1. Admin bisa melihat rekap pengunjung dan pemesan untuk rentang waktu apa pun dalam waktu kurang dari 3 detik.
2. Admin bisa menjawab pertanyaan seperti: "Minggu ini berapa pengunjung? Dari Instagram atau Google? Venue mana yang paling banyak dilihat tapi jarang dibooking?"
3. Semua pekerjaan operasional (venue, pengajuan, booking, refund) bisa dilakukan tanpa membuka database langsung.
4. Data pribadi pemesan tetap terlindungi dan setiap perubahan penting tercatat.

### Di luar cakupan versi ini

- Analitik iklan berbayar (biaya per klik, dan sejenisnya)
- Pelacakan pengunjung lintas situs atau sidik jari perangkat
- Aplikasi admin khusus HP (cukup responsif untuk tablet, dan bisa dibaca di HP)
- Kirim pesan massal (broadcast WhatsApp/email)

## 3. Pengguna admin

| Peran | Hak akses |
|---|---|
| **Admin** | Semua menu, termasuk mengubah venue, menyetujui pengajuan, memproses refund, mengelola akun, dan mengekspor data pribadi pemesan |
| **Pemantau** (opsional, P1) | Hanya melihat menu Ringkasan, Rekap pengunjung, dan Rekap pemesan, tanpa akses Daftar/Detail pemesan (data pribadi selalu disamarkan atau disembunyikan), tanpa menu operasional & log, dan tanpa tombol ubah maupun ekspor data pribadi |

Peran disimpan di `profiles.peran`. Halaman `/admin` dilindungi middleware (harus login dan perannya admin/pemantau) dan RLS di database. Login memakai Supabase Auth (email + kata sandi). Autentikasi dua langkah (TOTP) diwajibkan untuk peran admin (P1).

## 4. Definisi angka

Semua angka di dashboard memakai definisi ini. Zona waktu WIB.

| Istilah | Definisi |
|---|---|
| **Pengunjung unik** | Jumlah `visitor_id` berbeda dalam rentang waktu. `visitor_id` adalah ID acak yang disimpan di cookie pihak pertama selama 12 bulan. Satu orang di dua perangkat terhitung dua |
| **Kunjungan (sesi)** | Rangkaian aktivitas satu pengunjung. Sesi berakhir setelah 30 menit tanpa aktivitas atau pergantian hari |
| **Tampilan halaman** | Jumlah event `page_view` |
| **Tampilan venue** | Jumlah event `venue_view` (halaman detail venue dibuka) |
| **Pengunjung baru / kembali** | Baru: kunjungan pertama `visitor_id` terjadi di rentang waktu itu. Kembali: pernah berkunjung sebelumnya |
| **Sumber kunjungan** | Dari `utm_source` bila ada, selain itu dari domain referrer, lalu dinormalisasi ke kolom `sumber`: Google, Instagram, WhatsApp, Facebook, TikTok, Lainnya, atau "Langsung" (tanpa referrer) |
| **Booking dibuat** | Booking yang berhasil mengunci slot (`hold_slots` sukses) |
| **Booking lunas** | Booking berstatus lunas atau selesai |
| **Konversi** | Booking lunas ÷ kunjungan, dalam persen |
| **Pendapatan** | Jumlah pembayaran lunas dikurangi refund yang selesai, dalam rupiah |
| **Pemesan unik** | Jumlah `customers` berbeda yang membuat booking lunas |
| **Pemesan baru / kembali** | Baru: booking lunas pertamanya terjadi di rentang waktu itu. Kembali: pernah punya booking lunas sebelumnya |
| **Okupansi** | Jam yang terisi (booking berstatus lunas atau selesai — baik online maupun walk-in — ditambah slot diblokir) ÷ total jam buka semua lapangan aktif |

Pengunjung yang menolak pencatatan (PRD F-18) tidak terhitung, sehingga semua angka pengunjung ditampilkan dengan keterangan "perkiraan". Angka booking dan pendapatan selalu lengkap karena diambil dari tabel booking.

## 5. Pencatatan kunjungan

### 5.1 Event yang dicatat

| Event | Kapan dikirim | Data tambahan |
|---|---|---|
| `page_view` | Setiap halaman publik dibuka (termasuk navigasi di dalam aplikasi) | path |
| `search` | Form cari dikirim | kecamatan, tanggal, jam, `jumlah_hasil` (disimpan di `properti`) |
| `filter_apply` | Filter diterapkan | filter yang aktif (disimpan di `properti`) |
| `venue_view` | Halaman detail venue dibuka | venue_id |
| `slot_select` | Pertama kali memilih jam di halaman venue | venue_id |
| `checkout_start` | Form data pemesan mulai diisi | venue_id |
| `booking_hold` | Slot berhasil dikunci | venue_id, kode booking |
| `payment_success` | Pembayaran berhasil | venue_id, kode booking, total |
| `booking_cancel` | Booking dibatalkan | venue_id, kode booking |

Event `booking_hold`, `payment_success`, dan `booking_cancel` juga dicatat dari server (dari RPC), sehingga tetap terhitung walau pengunjung menolak pencatatan (`visitor_id` dan `session_id` dibiarkan `NULL`). Bila pengunjung menyetujui pencatatan, browser meneruskan `visitor_id` dan `session_id` saat `hold_slots` sehingga event server tersambung dalam sesi yang sama untuk corong (`AD-16`) dan jalur kunjungan (`AD-24`). Hanya event dari browser yang mengikuti pilihan pengunjung.

### 5.2 Cara pencatatan

- Browser mengirim event ke route handler `/api/track` (Next.js), lalu server menulis ke `analytics_events` memakai kunci service role. Browser tidak menulis langsung ke tabel.
- `visitor_id` dan `session_id` dibuat di browser (UUID acak). Tidak memakai nama, email, atau nomor WA.
- Perangkat dan browser dibaca dari user agent. Kota dari header lokasi Vercel. **Alamat IP tidak disimpan.**
- Bot dan crawler (user agent yang dikenal) dibuang. Batas 120 event per menit per `visitor_id`.
- Setelah pengunjung booking, `customer_id` ditautkan ke `analytics_events` milik `visitor_id` yang sama (termasuk sesi sebelum booking dan event berikutnya), supaya admin bisa melihat jalur kunjungan pemesan.
- Pengunjung yang memilih "Tolak" di banner tidak mengirim event apa pun dari browser.
- Halaman `/admin` dan `/mitra` tidak dicatat.

### 5.3 Penyimpanan

- `analytics_events` (data mentah) disimpan 13 bulan, lalu dihapus otomatis lewat `pg_cron`.
- `daily_stats` (ringkasan per hari per venue, sumber, perangkat) disimpan selamanya dan dipakai dashboard supaya cepat.
- Ringkasan diperbarui setiap jam. Angka hari ini dihitung langsung dari data mentah.

## 6. Fitur

Prioritas: **P0** wajib untuk peluncuran, **P1** segera setelahnya, **P2** nanti.

### 6.1 Ringkasan (beranda admin)

| ID | Fitur | Prioritas | Keterangan |
|---|---|---|---|
| AD-01 | Kartu angka utama | P0 | Pengunjung unik, kunjungan, booking lunas, pendapatan, konversi, okupansi. Masing-masing dengan perubahan dibanding periode sebelumnya (naik/turun, persen) |
| AD-02 | Grafik tren | P0 | Garis per hari: kunjungan dan booking lunas dalam satu grafik (dua sumbu) |
| AD-03 | Perlu perhatian | P0 | Daftar singkat: pengajuan venue menunggu, refund menunggu, booking dikunci yang hampir hangus, venue mitra tanpa foto |
| AD-04 | Aktivitas terbaru | P1 | 10 booking dan pengajuan terakhir |

### 6.2 Rekap pengunjung

| ID | Fitur | Prioritas | Keterangan |
|---|---|---|---|
| AD-10 | Tren pengunjung | P0 | Grafik pengunjung unik, kunjungan, tampilan halaman per hari/minggu/bulan, bisa dipilih |
| AD-11 | Pengunjung baru vs kembali | P0 | Angka dan proporsi, ditampilkan sebagai batang bertumpuk per periode |
| AD-12 | Sumber kunjungan | P0 | Tabel + batang: Google, Instagram, WhatsApp, Langsung, dan lainnya. Kolom: kunjungan, pengunjung, booking lunas, konversi |
| AD-13 | Perangkat | P0 | HP / tablet / desktop: kunjungan dan konversi |
| AD-14 | Halaman teratas | P0 | 10 halaman dengan tampilan terbanyak |
| AD-15 | Venue paling dilihat | P0 | Per venue: tampilan venue, booking lunas, konversi. Venue dengan banyak tampilan tapi konversi rendah ditandai |
| AD-16 | Corong booking | P0 | Kunjungan → lihat venue → pilih jam → isi data → slot dikunci → lunas. Jumlah dan persen yang lanjut di tiap langkah |
| AD-17 | Pencarian populer | P1 | Kecamatan dan jam yang paling sering dicari, termasuk pencarian yang tidak menemukan slot kosong |
| AD-18 | Waktu kunjungan | P1 | Heatmap hari × jam: kapan orang paling banyak berkunjung |
| AD-19 | Kota pengunjung | P1 | 10 kota teratas |

### 6.3 Rekap pemesan dan data pemesan

| ID | Fitur | Prioritas | Keterangan |
|---|---|---|---|
| AD-20 | Ringkasan pemesan | P0 | Pemesan unik, pemesan baru vs kembali, rata-rata booking per pemesan, rata-rata nilai booking |
| AD-21 | Booking per venue | P0 | Tabel per venue: booking lunas, jam terjual, pendapatan, okupansi, pembatalan |
| AD-22 | Jam ramai | P0 | Heatmap hari × jam dari booking lunas |
| AD-23 | Daftar pemesan | P0 | Tabel: nama, nomor WA (sebagian disamarkan, klik untuk melihat penuh dan tercatat di log), email, jumlah booking, total belanja, booking pertama & terakhir, punya akun atau tidak. Cari, urutkan, saring per venue |
| AD-24 | Detail pemesan | P0 | Profil + riwayat booking + jalur kunjungan terakhir sebelum booking |
| AD-25 | Hapus data pemesan | P0 | Untuk permintaan penghapusan data: `nama`, `no_wa`, dan `email` dikosongkan (`NULL`) dan `dihapus_pada` diisi, booking tetap ada untuk laporan keuangan. Wajib konfirmasi dan tercatat di log |
| AD-26 | Pemesan setia | P1 | Daftar pemesan dengan ≥ 3 booking lunas dalam 60 hari |

### 6.4 Operasional

| ID | Fitur | Prioritas | Keterangan |
|---|---|---|---|
| AD-30 | Kelola venue | P0 | Tabel venue: status, terverifikasi, bisa booking, unggulan & urutan, jumlah lapangan, jumlah foto. Ubah detail venue, lapangan, harga |
| AD-31 | Venue unggulan | P0 | Pilih 4 sampai 6 venue dan atur urutan dengan seret-lepas. Hanya venue terverifikasi dengan foto yang bisa dipilih |
| AD-32 | Pengajuan venue | P0 | Daftar pengajuan dengan status (`menunggu` / `disetujui` / `ditolak`). Setujui: membuat venue draf, akun mitra, dan mengirim undangan login ke email pemilik. Tolak: wajib isi alasan |
| AD-33 | Booking | P0 | Semua booking: cari kode/nama/WA, saring status, venue, tanggal. Detail, batalkan, tandai check-in |
| AD-34 | Pembayaran & refund | P0 | Daftar pembayaran. Proses refund dengan alasan. Status refund |
| AD-35 | Akun & mitra | P0 | Daftar akun admin, pemantau, mitra, dan venue yang dikelola. Undang, nonaktifkan, ubah peran |
| AD-36 | Pencairan dana | P1 | Rekap per venue per periode dan status pencairan |
| AD-37 | Log aktivitas | P0 | Semua perubahan oleh admin: siapa, apa, kapan, data sebelum dan sesudah |

### 6.5 Laporan dan ekspor

| ID | Fitur | Prioritas | Keterangan |
|---|---|---|---|
| AD-40 | Ekspor CSV | P0 | Dari setiap tabel rekap dan daftar, sesuai filter yang aktif. Ekspor data pribadi hanya untuk peran admin dan tercatat di log |
| AD-41 | Laporan bulanan | P1 | Satu halaman ringkasan bulan (pengunjung, sumber, booking, pendapatan, venue teratas), bisa dicetak/diunduh PDF |

### 6.6 Filter global

Berlaku di semua halaman rekap:
- **Rentang tanggal:** Hari ini, Kemarin, 7 hari, 30 hari, Bulan ini, Bulan lalu, Tahun ini, atau pilih sendiri. Bandingkan otomatis dengan periode sebelumnya yang sama panjang.
- **Venue** (satu atau beberapa), **kecamatan**, **perangkat**, **sumber kunjungan**.
- Filter tersimpan di URL supaya tampilan rekap bisa dibagikan ke admin lain.

## 7. Alur utama admin

**Rekap mingguan**
1. Buka `/admin` → pilih "7 hari"
2. Lihat kartu angka dan tren, cek apakah ada yang turun tajam
3. Buka Rekap Pengunjung → Sumber kunjungan: dari mana pengunjung datang
4. Buka Corong booking: di langkah mana paling banyak orang berhenti
5. Ekspor CSV bila perlu dilaporkan

**Menyetujui venue baru**
1. Ringkasan → "Perlu perhatian" → pengajuan menunggu
2. Periksa data, hubungi pemilik lewat nomor yang diberikan untuk verifikasi
3. Setujui → venue draf dan akun mitra dibuat, undangan login terkirim
4. Setelah mitra melengkapi lapangan, harga, dan foto → nyalakan Terverifikasi dan Bisa booking

**Permintaan hapus data**
1. Data pemesan → cari nomor WA
2. Detail pemesan → Hapus data pribadi → konfirmasi
3. Log aktivitas mencatat permintaan itu

## 8. Kebutuhan non-fungsional

- **Kecepatan:** halaman rekap tampil < 3 detik untuk rentang 12 bulan, karena memakai `daily_stats`. Data mentah hanya dipakai untuk hari ini dan detail pemesan.
- **Keamanan:**
  - semua query admin lewat server (Server Components / route handler) atau RPC dengan pengecekan peran
  - RLS: hanya admin yang bisa membaca `customers`, `analytics_events`, dan `admin_audit_log`
  - sesi admin berakhir setelah 12 jam tidak aktif (ditangani di aplikasi lewat `proxy.ts`/cookie aktivitas atau pengaturan sesi Auth)
- **Privasi:**
  - nomor WA disamarkan secara default (`0812****7890`)
  - melihat data penuh, ekspor data pribadi, dan hapus data tercatat di log
  - tidak ada alamat IP yang disimpan
- **Akurasi:** angka yang sama di halaman berbeda harus sama persis (memakai definisi di bagian 4 dan fungsi query yang sama).
- **Responsif:** nyaman di desktop dan tablet. Di HP, ringkasan dan tabel tetap bisa dibaca (tabel bergeser menyamping).
- **Aksesibilitas:** setiap grafik punya tabel data alternatif dan tidak bergantung pada warna saja.

## 9. Data dan query

| Kebutuhan | Sumber |
|---|---|
| Kartu angka dan tren | RPC `admin_summary(dari, sampai, filter)` dari `daily_stats` + data hari ini |
| Sumber, perangkat, halaman, venue | RPC `admin_visitor_breakdown(dari, sampai, dimensi, filter)` |
| Corong | RPC `admin_funnel(dari, sampai, filter)`: menghitung sesi yang mencapai tiap event secara berurutan |
| Heatmap | RPC `admin_heatmap(dari, sampai, jenis, filter)`: jenis = kunjungan atau booking |
| Pemesan | View `customer_stats` (jumlah booking, total belanja, booking pertama/terakhir per customer) |
| Log | Trigger pada tabel `venues`, `venue_applications`, `bookings`, `refunds`, `payouts`, `customers`, `profiles` ditambah pencatatan dari server untuk aksi baca/ekspor data pribadi (`lihat_data_pribadi`, `ekspor_data_pribadi`) ke `admin_audit_log` |

Semua RPC admin memeriksa `profiles.peran` (dan `profiles.aktif = true`) di dalam fungsi (`security definer` + cek peran), mengembalikan periode saat ini beserta periode pembanding sebelumnya, serta menyamarkan atau menolak data pribadi untuk peran pemantau. Trigger audit log hanya mencatat perubahan yang dilakukan oleh pelaku berwenang (admin/mitra), bukan aktivitas booking tamu atau `pg_cron` sistem.

## 10. Kriteria penerimaan

- Angka pengunjung unik, kunjungan, booking lunas, dan pendapatan di Ringkasan sama dengan di halaman rekap untuk rentang dan filter yang sama.
- Mengubah rentang tanggal memperbarui semua kartu, grafik, dan tabel, serta perbandingan periode sebelumnya.
- Kunjungan dari link dengan `?utm_source=instagram` muncul di sumber "Instagram".
- Pengunjung yang memilih "Tolak" tidak menambah angka pengunjung, tetapi booking lunasnya tetap terhitung.
- Akun mitra, pemain, atau tamu yang membuka `/admin` diarahkan ke halaman masuk, dan RPC admin menolak mereka di database.
- Hapus data pemesan mengosongkan nama, WA, dan email, sementara laporan pendapatan tidak berubah.
- Ekspor CSV berisi baris yang sama dengan tabel yang sedang difilter.
- Rekap 12 bulan tampil < 3 detik dengan 100.000 event uji.

## 11. Pertanyaan terbuka

- Apakah perlu peran Pemantau sejak awal, misalnya untuk dosen atau klien?
- Apakah mitra juga boleh melihat rekap pengunjung untuk venue miliknya (versi terbatas)?
- Berapa lama data pemesan disimpan setelah booking terakhir?
