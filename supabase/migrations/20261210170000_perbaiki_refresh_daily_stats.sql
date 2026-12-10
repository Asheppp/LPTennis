-- refresh_daily_stats() gagal: variabel PL/pgSQL `jumlah` bentrok dengan kolom `jumlah`
-- (payments.jumlah dan alias di CTE), sehingga cron tiap jam selalu error. Variabel diganti nama.

create or replace function public.refresh_daily_stats(p_hari integer default 35)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  awal date := hari_ini - (greatest(coalesce(p_hari, 35), 1) - 1);
  awal_ts timestamptz := (awal::timestamp at time zone 'Asia/Jakarta');
  akhir_ts timestamptz := ((hari_ini + 1)::timestamp at time zone 'Asia/Jakarta');
  baris_ditulis integer;
begin
  -- Hanya jendela yang dihitung ulang. Baris lama di luar jendela tetap disimpan selamanya.
  delete from public.daily_stats where tanggal between awal and hari_ini;

  with event_mentah as (
    select
      e.terjadi_pada at time zone 'Asia/Jakarta' as waktu,
      e.venue_id,
      coalesce(nullif(e.sumber, ''), 'Langsung') as sumber,
      e.perangkat,
      e.session_id,
      e.visitor_id,
      e.nama_event
    from public.analytics_events e
    where e.terjadi_pada >= awal_ts
      and e.terjadi_pada < akhir_ts
      and e.nama_event in (
        'page_view', 'search', 'filter_apply', 'venue_view', 'slot_select', 'checkout_start'
      )
  ),
  event_harian as (
    select
      (m.waktu)::date as tanggal,
      m.venue_id,
      m.sumber,
      m.perangkat,
      count(distinct m.session_id) filter (where m.session_id is not null)::integer as kunjungan,
      count(distinct m.visitor_id) filter (where m.visitor_id is not null)::integer
        as pengunjung_unik,
      count(*) filter (where m.nama_event = 'page_view')::integer as tampilan_halaman,
      count(*) filter (where m.nama_event = 'venue_view')::integer as tampilan_venue
    from event_mentah m
    group by 1, 2, 3, 4
  ),
  sesi_dimensi as (
    select distinct on (m.session_id) m.session_id, m.sumber, m.perangkat
    from event_mentah m
    where m.session_id is not null
    order by m.session_id, m.waktu
  ),
  visitor_dimensi as (
    select distinct on (m.visitor_id) m.visitor_id, m.sumber, m.perangkat
    from event_mentah m
    where m.visitor_id is not null
    order by m.visitor_id, m.waktu
  ),
  booking_dimensi as (
    select
      b.id,
      coalesce(s.sumber, v.sumber) as sumber,
      coalesce(s.perangkat, v.perangkat) as perangkat
    from public.bookings b
    left join sesi_dimensi s on s.session_id = b.session_id
    left join visitor_dimensi v on v.visitor_id = b.visitor_id
    where (b.dibuat_pada >= awal_ts and b.dibuat_pada < akhir_ts)
       or (b.dilunasi_pada >= awal_ts and b.dilunasi_pada < akhir_ts)
  ),
  booking_dibuat as (
    select
      (b.dibuat_pada at time zone 'Asia/Jakarta')::date as tanggal,
      b.venue_id,
      coalesce(d.sumber, 'Tidak diketahui') as sumber,
      d.perangkat,
      count(*)::integer as jumlah
    from public.bookings b
    left join booking_dimensi d on d.id = b.id
    where b.sumber = 'online'
      and b.dibuat_pada >= awal_ts
      and b.dibuat_pada < akhir_ts
    group by 1, 2, 3, 4
  ),
  booking_lunas as (
    select
      (b.dilunasi_pada at time zone 'Asia/Jakarta')::date as tanggal,
      b.venue_id,
      coalesce(d.sumber, 'Tidak diketahui') as sumber,
      d.perangkat,
      count(*)::integer as jumlah,
      coalesce(sum(p.jumlah), 0)::bigint as pendapatan
    from public.bookings b
    left join booking_dimensi d on d.id = b.id
    left join (
      select booking_id, sum(jumlah)::bigint as jumlah
      from public.payments
      group by booking_id
    ) p on p.booking_id = b.id
    where b.status in ('lunas', 'selesai')
      and b.dilunasi_pada >= awal_ts
      and b.dilunasi_pada < akhir_ts
    group by 1, 2, 3, 4
  )
  insert into public.daily_stats (
    tanggal, venue_id, sumber, perangkat, kunjungan, pengunjung_unik,
    tampilan_halaman, tampilan_venue, booking_dibuat, booking_lunas, pendapatan,
    diperbarui_pada
  )
  select
    tanggal,
    venue_id,
    sumber,
    perangkat,
    sum(kunjungan)::integer,
    sum(pengunjung_unik)::integer,
    sum(tampilan_halaman)::integer,
    sum(tampilan_venue)::integer,
    sum(booking_dibuat)::integer,
    sum(booking_lunas)::integer,
    sum(pendapatan)::bigint,
    now()
  from (
    select
      tanggal, venue_id, sumber, perangkat, kunjungan, pengunjung_unik,
      tampilan_halaman, tampilan_venue, 0 as booking_dibuat, 0 as booking_lunas,
      0::bigint as pendapatan
    from event_harian
    union all
    select
      tanggal, venue_id, sumber, perangkat, 0, 0, 0, 0, jumlah, 0, 0::bigint
    from booking_dibuat
    union all
    select
      tanggal, venue_id, sumber, perangkat, 0, 0, 0, 0, 0, jumlah, pendapatan
    from booking_lunas
  ) gabungan
  group by 1, 2, 3, 4;

  get diagnostics baris_ditulis = row_count;
  return baris_ditulis;
end;
$$;
