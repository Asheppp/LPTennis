-- =============================================================================
-- Penjadwalan dan sinyal real-time (PROMPT-BOOKING-WA bagian 2 dan 3).
-- 1. pg_cron: booking yang lewat batas waktu → hangus tiap menit; data rate limit lama dibersihkan.
-- 2. Realtime Broadcast: setiap perubahan jam (booking_slots, slot_blocks) mengirim sinyal ke
--    channel publik "jadwal:{venue_id}" berisi lapangan dan tanggal saja (tanpa data pemesan).
--    Halaman venue lalu mengambil ulang slot_availability. Bila channel publik tidak tersedia,
--    halaman memakai polling.
-- =============================================================================

create extension if not exists pg_cron;
grant usage on schema cron to postgres;

select cron.schedule(
  'lptennis-expire-bookings',
  '* * * * *',
  $$select public.expire_bookings()$$
);

select cron.schedule(
  'lptennis-bersihkan-batas-permintaan',
  '17 3 * * *',
  $$delete from private.batas_permintaan where jendela_mulai < now() - interval '1 day'$$
);

create function private.siarkan_perubahan_jadwal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  baris record;
  venue uuid;
begin
  if tg_op = 'DELETE' then
    baris := old;
  else
    baris := new;
  end if;
  select c.venue_id into venue from public.courts c where c.id = baris.court_id;
  if venue is not null then
    begin
      perform realtime.send(
        jsonb_build_object('court_id', baris.court_id, 'tanggal', baris.tanggal),
        'jadwal_berubah',
        'jadwal:' || venue::text,
        false
      );
    exception when others then
      -- Sinyal real-time hanya pelengkap; booking tidak boleh gagal karena ini.
      null;
    end;
  end if;
  return null;
end;
$$;

revoke all on function private.siarkan_perubahan_jadwal() from public;
grant execute on function private.siarkan_perubahan_jadwal() to anon, authenticated, service_role;

create trigger siarkan_perubahan_jadwal
  after insert or delete on public.booking_slots
  for each row execute function private.siarkan_perubahan_jadwal();

create trigger siarkan_perubahan_jadwal
  after insert or update or delete on public.slot_blocks
  for each row execute function private.siarkan_perubahan_jadwal();
