-- =============================================================================
-- Pengaturan booking (PRD-ADMIN AD-39, PROMPT-BOOKING-WA bagian 1).
-- Hanya admin yang bisa membaca dan mengubah. Fungsi booking (security definer) membacanya
-- untuk batas waktu, nomor WA tujuan, dan template pesan.
-- Nomor WA admin diisi oleh `npm run db:seed:pengaturan` (dari SEED_WA_ADMIN di .env.local),
-- tidak ditulis di migrasi; nanti diubah dari halaman Pengaturan admin (Tahap 6).
-- =============================================================================

create table public.settings (
  kunci text primary key check (kunci ~ '^[a-z0-9_]+$'),
  nilai jsonb not null,
  diubah_pada timestamptz not null default now(),
  diubah_oleh uuid references auth.users (id) on delete set null
);
create index settings_diubah_oleh_idx on public.settings (diubah_oleh);

alter table public.settings enable row level security;

create policy "admin membaca pengaturan" on public.settings
  for select to authenticated using ((select private.is_admin()));
create policy "admin menambah pengaturan" on public.settings
  for insert to authenticated with check ((select private.is_admin()));
create policy "admin mengubah pengaturan" on public.settings
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

grant select, insert, update on public.settings to authenticated;
grant all on public.settings to service_role;
revoke all on public.settings from anon;

-- Catat siapa dan kapan pengaturan diubah.
create function private.cap_waktu_pengaturan()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.diubah_pada := now();
  new.diubah_oleh := auth.uid();
  return new;
end;
$$;
grant execute on function private.cap_waktu_pengaturan() to authenticated, service_role;

create trigger cap_waktu_pengaturan
  before insert or update on public.settings
  for each row execute function private.cap_waktu_pengaturan();

-- Isi awal. Variabel template ditulis {nama_variabel}; daftar lengkap di README.
insert into public.settings (kunci, nilai) values
  ('wa_admin', to_jsonb(''::text)),
  ('instruksi_bayar', to_jsonb(
    'Transfer ke [NAMA BANK] [NO REKENING] a.n. [ATAS NAMA], atau scan QRIS yang dikirim admin. '
    || 'Kirim bukti transfer di chat ini.'::text)),
  ('batas_konfirmasi_menit', to_jsonb(60)),
  ('batas_bayar_menit', to_jsonb(180)),
  ('batas_bayar_sebelum_main_menit', to_jsonb(120)),
  ('template_wa_konfirmasi', to_jsonb(
$t$Halo Admin LP Tennis, saya mau konfirmasi booking:

Kode booking : {kode}
Nama         : {nama}
Venue        : {venue}
Lapangan     : {lapangan}
Tanggal      : {tanggal}
Jam          : {jam} ({durasi} jam)
Tambahan     : {tambahan}
Perkiraan total : {total}

Cek pesanan: {link_cek}

Mohon info ketersediaan dan cara pembayarannya. Terima kasih.$t$::text)),
  ('template_wa_bayar', to_jsonb(
$t$Halo {nama}, booking {kode} di {venue} tersedia:
{tanggal}, {jam} ({durasi} jam), {lapangan}.

Total: {total}
Cara bayar: {instruksi_bayar}
Batas bayar: {batas_bayar}

Setelah membayar, kirim bukti transfer di chat ini ya. Terima kasih.$t$::text)),
  ('template_wa_pengingat', to_jsonb(
$t$Halo {nama}, pengingat untuk booking {kode} di {venue} ({tanggal}, {jam}).
Batas bayar: {batas_bayar}. Total: {total}
Cara bayar: {instruksi_bayar}
Kalau tidak dibayar sampai batas itu, jam akan dilepas otomatis.$t$::text)),
  ('template_wa_lunas', to_jsonb(
$t$Terima kasih {nama}, pembayaran booking {kode} sudah kami terima.

E-tiket: {link_tiket}
{venue}, {tanggal}, {jam} ({durasi} jam), {lapangan}.

Tunjukkan QR di e-tiket ke pengelola saat datang. Selamat bermain!$t$::text)),
  ('template_wa_tolak', to_jsonb(
$t$Halo {nama}, mohon maaf booking {kode} di {venue} ({tanggal}, {jam}) tidak bisa kami proses.
Alasan: {alasan}

Silakan pilih jam lain di {link_venue}. Terima kasih.$t$::text)),
  ('template_wa_batal', to_jsonb(
$t$Halo {nama}, booking {kode} di {venue} ({tanggal}, {jam}) sudah dibatalkan atau melewati batas waktu, jadi jamnya dilepas.
Untuk booking ulang: {link_venue}$t$::text))
on conflict (kunci) do nothing;
