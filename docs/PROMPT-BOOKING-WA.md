# Prompt: alur booking + konfirmasi pembayaran lewat WhatsApp

**Prompt ini menggantikan Tahap 3 di PROMPT-SUPABASE.md.** Tahap lain tetap berlaku. Sebelum mulai, taruh `PRD.md` (v0.5), `PRD-ADMIN.md` (v0.2), dan `DESIGN-ADMIN.md` (v0.2) di folder `docs/`.

---

Klien meminta **pembayaran tidak dilakukan di website, tetapi lewat WhatsApp dengan admin**. Website hanya untuk memilih jadwal dan mengajukan booking. Kerjakan alur booking sesuai `docs/PRD.md` bagian **1.3** (alur, status, batas waktu, template pesan), F-06, F-07, F-09, F-10, F-11, F-17, F-20, M-08, M-11, dan bagian 8; serta `docs/PRD-ADMIN.md` AD-29 dan AD-39. Tampilan antrian mengikuti `docs/DESIGN-ADMIN.md` 6.4b dan 6.4c.

## Kondisi database sekarang (sudah dicek)

Proyek Supabase `eavlnnuaatefwgrxyxww` sudah punya:
- tabel `bookings`, `booking_slots`, `booking_addons`, `payments`, `customers`, `venue_contacts`
- view `slot_availability`

Yang **belum** ada:
- fungsi (RPC) booking
- `pg_cron`

Aturan untuk tabel lama:
- `bookings.status` dibatasi `dikunci / menunggu_bayar / lunas / batal / selesai / hangus`
- `bookings.dikunci_sampai` wajib terisi untuk `dikunci` dan `menunggu_bayar`
- `payments` masih punya kolom `gateway_ref` dan status `menunggu / lunas / gagal / kedaluwarsa`

Data booking masih kosong, jadi aman diubah lewat migrasi baru. **Jangan mengedit migrasi lama.** Buat migrasi baru, dan cek dulu struktur terkini dengan tools Supabase MCP sebelum menulisnya.

## 1. Migrasi database

**Kolom dan aturan di `bookings`**
- Ganti nama `dikunci_sampai` menjadi `ditahan_sampai`.
- Ubah constraint status menjadi: `menunggu_konfirmasi`, `menunggu_bayar`, `lunas`, `selesai`, `ditolak`, `batal`, `hangus`. Default `menunggu_konfirmasi`.
- `ditahan_sampai` wajib terisi untuk `menunggu_konfirmasi` dan `menunggu_bayar`.
- Tambah kolom:
  - `jam_mulai smallint`, `durasi_jam smallint` (check 1–4)
  - `wa_dibuka_pada`
  - `dikonfirmasi_pada`, `dikonfirmasi_oleh`
  - `dilunasi_pada`, `dilunasi_oleh`
  - `alasan_batal`, `catatan_admin`

**Tabel `payments`**
- `metode` dibatasi `transfer / qris / tunai / lainnya`
- ganti `gateway_ref` → `referensi`
- tambah `dicatat_oleh`
- hapus kolom status (pembayaran yang dicatat berarti sudah diterima)

**Tabel lain**
- `venue_contacts`: tambah `wa_booking text` (opsional).
- Tabel baru `settings (kunci text primary key, nilai jsonb, diubah_pada, diubah_oleh)`, hanya admin yang bisa membaca dan menulis. Seed awal:
  - `wa_admin` (kosong, diisi dari dashboard)
  - `instruksi_bayar` (teks contoh dengan `[NAMA BANK]`, `[NO REKENING]`, `[ATAS NAMA]`)
  - `batas_konfirmasi_menit` = 60
  - `batas_bayar_menit` = 180
  - `batas_bayar_sebelum_main_menit` = 120
  - `template_wa_*` (teks template dari PRD 1.3)

**`slot_availability`**
- Jam dianggap terisi bila ada booking berstatus `menunggu_konfirmasi`, `menunggu_bayar`, `lunas`, atau `selesai` dengan `ditahan_sampai` belum lewat (untuk dua status pertama), atau ada `slot_blocks`.
- View ini tetap tidak memuat data pemesan.

**RLS**
- Admin: semua.
- Mitra: hanya booking dan payment venue miliknya.
- Publik: tidak bisa membaca `bookings`, `payments`, `customers`, maupun `settings`.

## 2. Fungsi database (RPC)

Semua fungsi `security definer` dengan `search_path` dikunci, dan mengecek peran bila khusus admin/mitra.

- **`create_booking(p_venue, p_court, p_tanggal, p_jam_mulai, p_durasi, p_nama, p_no_wa, p_email, p_addons jsonb, p_visitor_id, p_session_id)`**
  - Dalam satu transaksi:
    - venue `bisa_booking`
    - jam dalam jam buka–tutup dan durasi tidak melewati jam tutup
    - tanggal tidak lewat (WIB)
    - normalkan WA ke `62…`
    - batas 2 booking belum lunas per nomor WA
    - buat/temukan `customers` (isi `persetujuan_pada`)
    - hitung total dari `price_rules` + `addons`
    - insert `bookings` (`menunggu_konfirmasi`, `ditahan_sampai = now() + batas_konfirmasi`)
    - insert `booking_slots` untuk setiap jam
  - Bentrok constraint unik → raise error dengan kode yang bisa dikenali, misalnya `JAM_SUDAH_DIAMBIL`, beserta jam yang bentrok.
  - Mengembalikan `kode`, `akses_token`, `ditahan_sampai`, `total`.
- **`mark_wa_opened(p_kode, p_token)`**: mengisi `wa_dibuka_pada` (pertama kali saja).
- **`confirm_booking(p_kode)`**: admin/mitra venue.
  - `menunggu_konfirmasi` → `menunggu_bayar`
  - `ditahan_sampai = least(now() + batas_bayar, waktu_main - batas_bayar_sebelum_main)`
  - isi `dikonfirmasi_*`
- **`mark_paid(p_kode, p_metode, p_jumlah, p_referensi)`**: admin/mitra.
  - `menunggu_bayar` (atau `menunggu_konfirmasi`, langsung) → `lunas`
  - insert `payments`, isi `dilunasi_*`, kosongkan `ditahan_sampai`
- **`reject_booking(p_kode, p_alasan)`**: admin/mitra. Status `ditolak`, hapus `booking_slots`.
- **`extend_hold(p_kode, p_menit)`**: admin/mitra. Perpanjang `ditahan_sampai` (maksimal +120 menit).
- **`cancel_booking(p_kode, p_no_wa)`**: pemain dari "Cek pesanan". Hanya untuk status `menunggu_konfirmasi` / `menunggu_bayar`. Status `batal`, hapus `booking_slots`. Booking yang sudah lunas dibatalkan lewat WhatsApp ke admin.
- **`get_booking_public(p_kode, p_token_or_wa)`**: data booking untuk halaman konfirmasi, cek pesanan, dan e-tiket. Kode harus cocok dengan token atau nomor WA. Nomor WA pemain tidak dikembalikan utuh.
- **`expire_bookings()`**: booking `menunggu_konfirmasi` / `menunggu_bayar` yang `ditahan_sampai < now()` → `hangus`, hapus `booking_slots`, catat event `booking_cancel`. Aktifkan ekstensi `pg_cron` dan jadwalkan tiap menit.

**Event rekap** (PRD-ADMIN 5.1): `booking_submit`, `wa_click`, `booking_confirmed`, `booking_paid`, `booking_cancel` ditulis dari fungsi-fungsi ini ke `analytics_events`.

## 3. Halaman pemain

**Halaman venue (`/venue/[slug]`)**, ganti pemilihan jam:
1. Pilih tanggal (7 hari).
2. Pilih lapangan.
3. Pilih **jam mulai**: grid jam, hanya yang kosong bisa diklik.
4. Pilih **durasi**: tombol 1 / 2 / 3 / 4 jam. Durasi yang menabrak jam terisi atau jam tutup dinonaktifkan dengan keterangan.
5. Ringkasan: jam `19.00–21.00`, **perkiraan total** (dari server), tambahan.
6. Form: nama, nomor WhatsApp, email (opsional), checkbox persetujuan + link Kebijakan Privasi, Cloudflare Turnstile.
7. Tombol **Booking Sekarang** → server action memanggil `create_booking`.
   - Kalau error `JAM_SUDAH_DIAMBIL`: tampilkan pesan, segarkan jadwal, dan kosongkan pilihan.

**Bar bawah di HP:**
- belum memilih: "Mulai dari Rp X / jam" + "Pilih jadwal"
- sudah memilih: "{durasi} jam · Perkiraan Rp Y" + "Booking Sekarang"

**Hapus dari halaman venue:** pilihan metode bayar, halaman `/pembayaran`, hitung mundur 15 menit, dan tombol "Saya sudah bayar (simulasi)". Hapus juga `PaymentProvider` / `SimulatedProvider` beserta test-nya.

**Halaman konfirmasi `/booking/[kode]?t=[token]`** (F-20):
- Judul "Booking diajukan, tinggal konfirmasi lewat WhatsApp".
- Kartu ringkasan: kode, venue, lapangan, tanggal, jam, durasi, tambahan, perkiraan total.
- Status (badge) + **hitung mundur** batas konfirmasi.
- Tombol utama besar berwarna hijau WhatsApp `#1F7A4D` (kontras putih ≥ 4.5:1), dengan ikon: **"Kirim konfirmasi via WhatsApp"**.
  - Link `https://wa.me/{nomor}?text={pesan}`, dengan pesan dari template `template_wa_konfirmasi` yang diisi data booking dan di-encode `encodeURIComponent`.
  - Nomor = `venue_contacts.wa_booking` yang terverifikasi, kalau tidak ada pakai `settings.wa_admin`.
  - Saat diklik, panggil `mark_wa_opened` lalu buka link.
- Langkah selanjutnya (1–3) dengan bahasa sederhana. Tombol sekunder "Salin pesan" untuk yang memakai WhatsApp di perangkat lain.
- Status ikut berubah otomatis (Realtime atau polling 30 detik): `menunggu_bayar` → "Admin sudah konfirmasi, cek WhatsApp untuk cara bayar". `lunas` → tombol "Lihat e-tiket".
- Kalau `settings.wa_admin` belum diisi: tampilkan pesan "Nomor admin belum diatur" dan catat error, jangan membuka link kosong.

**Cek pesanan `/cek-pesanan`** (F-17):
- Form kode + nomor WA (rate limit), lalu tampil halaman yang sama seperti halaman konfirmasi.
- Tombol **Batalkan booking** untuk status yang belum lunas.
- Tombol **Lihat e-tiket** bila sudah lunas.

**E-tiket `/tiket/[kode]?t=[token]`:** hanya tersedia bila `lunas` atau `selesai`. Selain itu, arahkan ke halaman konfirmasi.

**Halaman venue dan jadwal:** jam yang ditahan tampil "Terisi" tanpa detail. Realtime tetap menyegarkan grid jam.

## 4. Dashboard (admin dan mitra)

**Antrian konfirmasi** (PRD-ADMIN AD-29, DESIGN-ADMIN 6.4b):
- Di `/admin/antrian` untuk semua venue, dan di Dashboard Mitra untuk venue miliknya.
- Tab Menunggu konfirmasi / Menunggu bayar, urut batas waktu terdekat, hitung mundur, penanda "WA dibuka".
- **Chat WA:** membuka `https://wa.me/{nomor_pemain}?text={template}` di tab baru. Nomor pemain lengkap hanya dipakai di link, sedangkan di layar tetap disamarkan.
- **Konfirmasi tersedia:** panggil `confirm_booking`, lalu buka WA dengan template `template_wa_bayar` (berisi instruksi bayar dan batas bayar).
- **Tandai lunas:** dialog metode/jumlah/referensi → `mark_paid` → buka WA dengan template `template_wa_lunas` (berisi link e-tiket dengan token).
- **Tolak:** dialog alasan → `reject_booking` → buka WA dengan template `template_wa_tolak`.
- **Perpanjang:** `extend_hold`, +30 menit.
- Booking baru masuk lewat Supabase Realtime: sorotan, badge sidebar, dan judul tab browser `(3) Antrian`.

**Pengaturan** (AD-39, DESIGN-ADMIN 6.4c):
- `/admin/pengaturan` dengan tab WhatsApp, Pembayaran, Template pesan (editor + pratinjau dengan data contoh), Batas waktu.
- Validasi nomor WA (format 62…).
- Variabel template yang tidak dikenal ditandai.

**Papan jadwal mitra:** warna status baru sesuai DESIGN-ADMIN bagian 4 (ungu untuk menunggu konfirmasi).

**Walk-in:** tetap tersedia lewat fungsi yang sama dengan `sumber = 'walk_in'` dan langsung `lunas` bila pengelola mencatat pembayaran tunai.

## 5. Test

- **Test database:**
  - dua `create_booking` bersamaan di jam yang sama → hanya satu berhasil
  - durasi melewati jam tutup ditolak
  - batas 2 booking belum lunas per WA
  - `expire_bookings` mengubah status jadi hangus dan melepas jam
  - mitra OnoSant tidak bisa `confirm_booking` booking venue lain
  - anon tidak bisa membaca `bookings` dan `settings`
- **Vitest:**
  - normalisasi WA (`0812…`, `+62 812…`, `62812…`)
  - pengisian template dan encode link `wa.me`
  - perhitungan jam selesai dan durasi yang diizinkan
- **Playwright (viewport HP):**
  - pilih jam mulai + durasi → isi data → Booking Sekarang → halaman konfirmasi menampilkan link `wa.me` dengan pesan berisi kode booking
  - admin Konfirmasi tersedia → status di halaman pemain berubah
  - admin Tandai lunas → e-tiket bisa dibuka
  - pemain batal dari Cek pesanan → jam kembali kosong
- Jalankan typecheck, lint, test, dan build. Laporkan hasilnya, beserta screenshot halaman konfirmasi WA dan antrian admin.

## 6. Dokumentasi

- Perbarui README: alur booking WhatsApp, cara mengisi nomor WA admin dan instruksi bayar di Pengaturan sebelum dipakai.
- Catat keputusan di `docs/DECISIONS.md`.

Kerjakan berurutan: migrasi + RPC → halaman pemain → dashboard → test. Berhenti setelah migrasi + RPC selesai dan tunggu konfirmasi saya sebelum lanjut ke tampilan.
