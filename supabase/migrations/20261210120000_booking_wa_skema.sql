-- =============================================================================
-- Booking lewat WhatsApp (docs/PROMPT-BOOKING-WA.md bagian 1, PRD v0.5 §1.3 dan §8).
-- Tabel booking/payment masih kosong saat migrasi ini dibuat.
-- =============================================================================

-- bookings ------------------------------------------------------------------------
alter table public.bookings rename column dikunci_sampai to ditahan_sampai;

alter table public.bookings drop constraint bookings_check;
alter table public.bookings drop constraint bookings_status_check;
alter table public.bookings alter column status set default 'menunggu_konfirmasi';
alter table public.bookings add constraint bookings_status_check check (status in (
  'menunggu_konfirmasi', 'menunggu_bayar', 'lunas', 'selesai', 'ditolak', 'batal', 'hangus'
));
alter table public.bookings add constraint bookings_ditahan_check
  check (status not in ('menunggu_konfirmasi', 'menunggu_bayar') or ditahan_sampai is not null);

alter table public.bookings
  add column jam_mulai smallint not null check (jam_mulai between 0 and 23),
  add column durasi_jam smallint not null check (durasi_jam between 1 and 4),
  add column wa_dibuka_pada timestamptz,
  add column dikonfirmasi_pada timestamptz,
  add column dikonfirmasi_oleh uuid references auth.users (id) on delete set null,
  add column dilunasi_pada timestamptz,
  add column dilunasi_oleh uuid references auth.users (id) on delete set null,
  add column alasan_batal text,
  add column catatan_admin text;
alter table public.bookings add constraint bookings_jam_selesai_check
  check (jam_mulai + durasi_jam <= 24);

drop index public.bookings_kunci_idx;
create index bookings_ditahan_idx on public.bookings (ditahan_sampai)
  where status in ('menunggu_konfirmasi', 'menunggu_bayar');
create index bookings_dikonfirmasi_oleh_idx on public.bookings (dikonfirmasi_oleh);
create index bookings_dilunasi_oleh_idx on public.bookings (dilunasi_oleh);

-- Status booking hanya berubah lewat RPC (create_booking, confirm_booking, mark_paid, dst.),
-- jadi pengguna login tidak lagi boleh mengubah baris bookings secara langsung.
revoke update on public.bookings from authenticated;

-- payments: dicatat manual oleh admin/mitra setelah pembayaran diterima lewat WhatsApp ----
drop index public.payments_status_idx;
alter table public.payments drop constraint payments_status_check;
alter table public.payments drop column status;
alter table public.payments rename column gateway_ref to referensi;
alter table public.payments add column dicatat_oleh uuid references auth.users (id) on delete set null;
alter table public.payments add constraint payments_metode_check
  check (metode in ('transfer', 'qris', 'tunai', 'lainnya'));
update public.payments set dibayar_pada = dibuat_pada where dibayar_pada is null;
alter table public.payments alter column dibayar_pada set default now();
alter table public.payments alter column dibayar_pada set not null;
create index payments_dibayar_idx on public.payments (dibayar_pada);
create index payments_dicatat_oleh_idx on public.payments (dicatat_oleh);

-- venue_contacts: nomor WA khusus booking (opsional, harus diverifikasi admin) --------------
alter table public.venue_contacts
  add column wa_booking text check (wa_booking ~ '^62[0-9]{8,13}$');

-- Kontak (termasuk WA booking) yang diubah mitra harus diverifikasi ulang oleh admin.
create or replace function private.jaga_kontak_venue()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.request_pengguna() and not private.is_admin() then
    if tg_op = 'INSERT'
       or new.kontak_resmi is distinct from old.kontak_resmi
       or new.wa_booking is distinct from old.wa_booking then
      new.kontak_terverifikasi := false;
      new.diverifikasi_oleh := null;
      new.diverifikasi_pada := null;
    elsif new.kontak_terverifikasi is distinct from old.kontak_terverifikasi
       or new.diverifikasi_oleh is distinct from old.diverifikasi_oleh then
      raise exception 'Hanya admin yang bisa memverifikasi kontak.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- analytics_events: event booking lewat WhatsApp (PRD-ADMIN 5.1) ---------------------------
alter table public.analytics_events drop constraint analytics_events_nama_event_check;
alter table public.analytics_events add constraint analytics_events_nama_event_check
  check (nama_event in (
    'page_view', 'search', 'filter_apply', 'venue_view', 'slot_select', 'checkout_start',
    'booking_submit', 'wa_click', 'booking_confirmed', 'booking_paid', 'booking_cancel'
  ));

-- slot_availability: jam ditahan oleh booking yang belum lewat batas, booking lunas/selesai,
-- atau blokir mitra. Tetap tanpa data pemesan.
create or replace function private.baris_ketersediaan_slot()
returns table (court_id uuid, tanggal date, jam smallint, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.court_id, s.tanggal, s.jam,
         case when b.status in ('lunas', 'selesai') then 'terisi' else 'ditahan' end
  from public.booking_slots s
  join public.bookings b on b.id = s.booking_id
  join public.venues v on v.id = b.venue_id
  where v.status <> 'draf'
    and s.tanggal >= (now() at time zone 'Asia/Jakarta')::date
    and (b.status in ('lunas', 'selesai')
         or (b.status in ('menunggu_konfirmasi', 'menunggu_bayar') and b.ditahan_sampai > now()))
  union all
  select k.court_id, k.tanggal, j::smallint, 'diblokir'
  from public.slot_blocks k
  join public.courts c on c.id = k.court_id
  join public.venues v on v.id = c.venue_id
  cross join lateral generate_series(k.jam_mulai, k.jam_selesai - 1) as j
  where v.status <> 'draf'
    and k.tanggal >= (now() at time zone 'Asia/Jakarta')::date
$$;
