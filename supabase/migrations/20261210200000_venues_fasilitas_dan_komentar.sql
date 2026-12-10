-- =============================================================================
-- Perapian database tahap 1:
-- 1. Gabungkan facilities + venue_facilities ke kolom venues.fasilitas (text[] + CHECK + GIN).
-- 2. Tambahkan COMMENT ON TABLE / VIEW berbahasa Indonesia (1 kalimat) untuk semua tabel/view public.
-- =============================================================================

alter table public.venues
  add column if not exists fasilitas text[] not null default '{}';

alter table public.venues
  drop constraint if exists venues_fasilitas_check;

alter table public.venues
  add constraint venues_fasilitas_check check (
    fasilitas <@ array[
      'kantin',
      'kursi-tunggu',
      'lampu-malam',
      'musala',
      'parkir-mobil',
      'parkir-motor',
      'pelatih',
      'sewa-raket',
      'shower',
      'toilet-ruang-ganti'
    ]::text[]
  );

create index if not exists venues_fasilitas_gin_idx
  on public.venues using gin (fasilitas);

-- Backfill idempoten dari tabel lama venue_facilities (urut abjad, tanpa duplikat).
update public.venues v
set fasilitas = coalesce((
  select array_agg(distinct vf.facility_slug order by vf.facility_slug)
  from public.venue_facilities vf
  where vf.venue_id = v.id
), '{}'::text[]);

-- Komentar 1 kalimat (bahasa Indonesia) untuk seluruh tabel dan view di schema public.
-- Venue
comment on table public.venues is 'Daftar venue tenis beserta lokasi, jam operasional, aturan, status kemitraan, dan fasilitasnya.';
comment on table public.venue_contacts is 'Nomor telepon dan WhatsApp booking resmi venue yang hanya tampil ke publik setelah diverifikasi admin.';
comment on table public.venue_photos is 'Foto galeri venue di Supabase Storage beserta kategori, urutan, dan kredit sumbernya.';
comment on table public.courts is 'Daftar lapangan di setiap venue beserta jenis permukaan dan keterangan indoor atau lampu.';
comment on table public.price_rules is 'Aturan tarif sewa per jam untuk setiap lapangan berdasarkan hari kerja atau akhir pekan.';
comment on table public.addons is 'Item tambahan berbayar yang disediakan venue, seperti sewa raket, bola, atau minuman.';

-- Booking
comment on table public.bookings is 'Transaksi pemesanan lapangan beserta status konfirmasi WhatsApp, batas penahanan, dan total biaya.';
comment on table public.booking_slots is 'Slot jam yang dikunci oleh booking aktif dengan kunci unik untuk mencegah pemesanan ganda.';
comment on table public.booking_addons is 'Rincian item tambahan yang dipesan pemain pada setiap transaksi booking.';
comment on table public.slot_blocks is 'Daftar jam yang diblokir mitra atau admin untuk perawatan, turnamen, atau kebutuhan internal venue.';
comment on table public.payments is 'Catatan pembayaran manual yang diterima melalui WhatsApp atau tunai di venue oleh admin dan mitra.';
comment on table public.refunds is 'Catatan pengembalian dana untuk booking lunas yang dibatalkan beserta alasan dan statusnya.';
comment on table public.payouts is 'Rekap pencairan dana pendapatan booking online dari LP Tennis ke masing-masing venue per periode.';
comment on view public.slot_availability is 'View publik berisi ketersediaan jam kosong, ditahan, terisi, atau diblokir per lapangan tanpa data pribadi pemesan.';

-- Pemesan & akun
comment on table public.customers is 'Data pemesan yang dikenali berdasarkan nomor WhatsApp unik dan dapat ditautkan ke akun pemain opsional.';
comment on table public.profiles is 'Profil pengguna aplikasi yang menyimpan nama, peran akses, dan status keaktifan akun.';
comment on table public.venue_members is 'Penghubung akun mitra dengan venue yang berhak mereka kelola di Dashboard Mitra.';
comment on table public.wa_verifikasi is 'Kode verifikasi sementara enam digit untuk membuktikan kepemilikan nomor WhatsApp saat ditautkan ke akun pemain.';
comment on view public.customer_stats is 'View rekap jumlah booking, total belanja, serta tanggal booking pertama dan terakhir setiap pemesan.';

-- Admin & rekap
comment on table public.venue_applications is 'Formulir pendaftaran venue baru dari pemilik lapangan yang menunggu peninjauan admin.';
comment on table public.analytics_events is 'Catatan peristiwa kunjungan dan interaksi pengunjung anonim untuk laporan statistik serta corong booking.';
comment on table public.daily_stats is 'Ringkasan metrik kunjungan dan booking harian yang diperbarui berkala agar dashboard admin cepat dimuat.';
comment on table public.admin_audit_log is 'Catatan audit otomatis dan manual untuk setiap perubahan data penting serta akses data pribadi pemesan.';
comment on table public.settings is 'Pengaturan global aplikasi seperti nomor WhatsApp admin, instruksi bayar, template pesan, dan batas waktu.';
