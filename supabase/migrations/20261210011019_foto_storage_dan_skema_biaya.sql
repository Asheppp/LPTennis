-- Tahap 2: bucket foto venue di Supabase Storage (baca publik lewat URL publik).
-- Penulisan oleh mitra/admin ditambahkan di Tahap 4; sekarang hanya skrip server (secret key).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'venue-photos', 'venue-photos', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Selaraskan pilihan skema biaya dengan aplikasi (VenueFeeModel: 'gratis_awal', bukan 'gratis').
alter table public.venues drop constraint venues_skema_biaya_check;
alter table public.venues add constraint venues_skema_biaya_check
  check (skema_biaya in ('komisi', 'langganan', 'gratis_awal'));
