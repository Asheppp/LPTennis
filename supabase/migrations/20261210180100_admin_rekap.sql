-- =============================================================================
-- RPC rekap admin (PROMPT-SUPABASE Tahap 6, PRD-ADMIN §4, §6.1–6.3, §9).
--
-- Sumber angka (supaya angka yang sama di halaman berbeda selalu sama, PRD-ADMIN §8):
-- - Kunjungan, tampilan halaman, tampilan venue: daily_stats untuk hari sebelum hari ini, ditambah
--   hitungan langsung hari ini (private.statistik_harian). Kunjungan total = baris tanpa venue
--   (setiap sesi punya page_view), supaya sesi yang membuka beberapa venue tidak terhitung ganda.
-- - Pengunjung unik dan pengunjung baru: langsung dari analytics_events (tidak bisa dijumlahkan
--   dari ringkasan harian).
-- - Booking, pendapatan, okupansi: langsung dari bookings/payments/refunds (selalu lengkap).
--   Booking lunas, konversi, dan pendapatan memakai booking online saja; okupansi dan jam ramai
--   memakai semua booking lunas termasuk walk-in.
-- Filter (jsonb): {"venue": [uuid], "kecamatan": [text], "perangkat": [text], "sumber": [text]}.
-- Filter perangkat/sumber hanya berlaku untuk angka kunjungan.
-- Semua RPC memeriksa peran admin/pemantau di dalam fungsi.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Ringkasan harian: hitungan dipisah ke fungsi supaya bisa dipakai untuk "hari ini".
-- -----------------------------------------------------------------------------

create function private.statistik_harian(p_awal date, p_akhir date)
returns table (
  tanggal date,
  venue_id uuid,
  sumber text,
  perangkat text,
  kunjungan integer,
  pengunjung_unik integer,
  tampilan_halaman integer,
  tampilan_venue integer,
  booking_dibuat integer,
  booking_lunas integer,
  pendapatan bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with batas as (
    select (p_awal::timestamp at time zone 'Asia/Jakarta') as awal_ts,
           ((p_akhir + 1)::timestamp at time zone 'Asia/Jakarta') as akhir_ts
  ),
  event_mentah as (
    select
      e.terjadi_pada at time zone 'Asia/Jakarta' as waktu,
      e.venue_id,
      coalesce(nullif(e.sumber, ''), 'Langsung') as sumber,
      e.perangkat,
      e.session_id,
      e.visitor_id,
      e.nama_event
    from public.analytics_events e, batas
    where e.terjadi_pada >= batas.awal_ts
      and e.terjadi_pada < batas.akhir_ts
      and e.nama_event in (
        'page_view', 'search', 'filter_apply', 'venue_view', 'slot_select', 'checkout_start'
      )
  ),
  event_harian as (
    select
      m.waktu::date as tanggal,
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
    cross join batas
    left join sesi_dimensi s on s.session_id = b.session_id
    left join visitor_dimensi v on v.visitor_id = b.visitor_id
    where (b.dibuat_pada >= batas.awal_ts and b.dibuat_pada < batas.akhir_ts)
       or (b.dilunasi_pada >= batas.awal_ts and b.dilunasi_pada < batas.akhir_ts)
  ),
  booking_dibuat as (
    select
      (b.dibuat_pada at time zone 'Asia/Jakarta')::date as tanggal,
      b.venue_id,
      coalesce(d.sumber, 'Tidak diketahui') as sumber,
      d.perangkat,
      count(*)::integer as jumlah
    from public.bookings b
    cross join batas
    left join booking_dimensi d on d.id = b.id
    where b.sumber = 'online'
      and b.dibuat_pada >= batas.awal_ts
      and b.dibuat_pada < batas.akhir_ts
    group by 1, 2, 3, 4
  ),
  booking_lunas as (
    select
      (b.dilunasi_pada at time zone 'Asia/Jakarta')::date as tanggal,
      b.venue_id,
      coalesce(d.sumber, 'Tidak diketahui') as sumber,
      d.perangkat,
      count(*)::integer as jumlah,
      coalesce(sum(p.total_bayar), 0)::bigint as pendapatan
    from public.bookings b
    cross join batas
    left join booking_dimensi d on d.id = b.id
    left join (
      select pa.booking_id, sum(pa.jumlah)::bigint as total_bayar
      from public.payments pa
      group by pa.booking_id
    ) p on p.booking_id = b.id
    where b.sumber = 'online'
      and b.status in ('lunas', 'selesai')
      and b.dilunasi_pada >= batas.awal_ts
      and b.dilunasi_pada < batas.akhir_ts
    group by 1, 2, 3, 4
  )
  select
    g.tanggal,
    g.venue_id,
    g.sumber,
    g.perangkat,
    sum(g.kunjungan)::integer,
    sum(g.pengunjung_unik)::integer,
    sum(g.tampilan_halaman)::integer,
    sum(g.tampilan_venue)::integer,
    sum(g.booking_dibuat)::integer,
    sum(g.booking_lunas)::integer,
    sum(g.pendapatan)::bigint
  from (
    select eh.tanggal, eh.venue_id, eh.sumber, eh.perangkat, eh.kunjungan, eh.pengunjung_unik,
           eh.tampilan_halaman, eh.tampilan_venue, 0 as booking_dibuat, 0 as booking_lunas,
           0::bigint as pendapatan
    from event_harian eh
    union all
    select bd.tanggal, bd.venue_id, bd.sumber, bd.perangkat, 0, 0, 0, 0, bd.jumlah, 0, 0::bigint
    from booking_dibuat bd
    union all
    select bl.tanggal, bl.venue_id, bl.sumber, bl.perangkat, 0, 0, 0, 0, 0, bl.jumlah, bl.pendapatan
    from booking_lunas bl
  ) g
  group by 1, 2, 3, 4
$$;

create or replace function public.refresh_daily_stats(p_hari integer default 35)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  v_awal date := v_hari_ini - (greatest(coalesce(p_hari, 35), 1) - 1);
  v_baris integer;
begin
  -- Hanya jendela yang dihitung ulang. Baris lama di luar jendela tetap disimpan selamanya.
  delete from public.daily_stats where tanggal between v_awal and v_hari_ini;

  insert into public.daily_stats (
    tanggal, venue_id, sumber, perangkat, kunjungan, pengunjung_unik,
    tampilan_halaman, tampilan_venue, booking_dibuat, booking_lunas, pendapatan,
    diperbarui_pada
  )
  select s.tanggal, s.venue_id, s.sumber, s.perangkat, s.kunjungan, s.pengunjung_unik,
         s.tampilan_halaman, s.tampilan_venue, s.booking_dibuat, s.booking_lunas, s.pendapatan,
         now()
    from private.statistik_harian(v_awal, v_hari_ini) s;

  get diagnostics v_baris = row_count;
  return v_baris;
end;
$$;

-- -----------------------------------------------------------------------------
-- Fungsi bantu
-- -----------------------------------------------------------------------------

create function private.wajib_staf_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_staf_admin() then
    raise exception 'TIDAK_BERHAK' using detail = 'Halaman ini hanya untuk admin LP Tennis.';
  end if;
end;
$$;

create function private.wajib_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'TIDAK_BERHAK' using detail = 'Aksi ini hanya untuk admin LP Tennis.';
  end if;
end;
$$;

create function private.cek_rentang(p_dari date, p_sampai date)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_dari is null or p_sampai is null or p_sampai < p_dari or p_sampai - p_dari > 800 then
    raise exception 'RENTANG_TIDAK_VALID' using detail = 'Rentang tanggal tidak valid (maks. ±2 tahun).';
  end if;
end;
$$;

-- Daftar teks dari filter, atau NULL bila filter itu tidak diisi.
create function private.filter_teks(p_filter jsonb, p_kunci text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(p_filter -> p_kunci) = 'array' and jsonb_array_length(p_filter -> p_kunci) > 0
      then array(select jsonb_array_elements_text(p_filter -> p_kunci))
    else null
  end
$$;

-- Venue yang lolos filter venue + kecamatan, atau NULL bila keduanya kosong.
create function private.filter_venue(p_filter jsonb)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when private.filter_teks(p_filter, 'venue') is null
         and private.filter_teks(p_filter, 'kecamatan') is null then null
    else coalesce((
      select array_agg(v.id)
        from public.venues v
       where (private.filter_teks(p_filter, 'venue') is null
              or v.id::text = any(private.filter_teks(p_filter, 'venue')))
         and (private.filter_teks(p_filter, 'kecamatan') is null
              or v.kecamatan = any(private.filter_teks(p_filter, 'kecamatan')))
    ), '{}'::uuid[])
  end
$$;

-- Angka kunjungan per hari: daily_stats sampai kemarin + hitungan langsung hari ini.
create function private.stat_kunjungan(p_dari date, p_sampai date)
returns table (
  tanggal date,
  venue_id uuid,
  sumber text,
  perangkat text,
  kunjungan integer,
  tampilan_halaman integer,
  tampilan_venue integer,
  booking_lunas integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.tanggal, d.venue_id, coalesce(d.sumber, 'Langsung'), d.perangkat, d.kunjungan,
         d.tampilan_halaman, d.tampilan_venue, d.booking_lunas
    from public.daily_stats d
   where d.tanggal between p_dari
     and least(p_sampai, (now() at time zone 'Asia/Jakarta')::date - 1)
  union all
  select s.tanggal, s.venue_id, coalesce(s.sumber, 'Langsung'), s.perangkat, s.kunjungan,
         s.tampilan_halaman, s.tampilan_venue, s.booking_lunas
    from private.statistik_harian(
           greatest(p_dari, (now() at time zone 'Asia/Jakarta')::date),
           least(p_sampai, (now() at time zone 'Asia/Jakarta')::date)
         ) s
   where (now() at time zone 'Asia/Jakarta')::date between p_dari and p_sampai
$$;

-- Okupansi (PRD-ADMIN §4): jam terisi (lunas + walk-in + diblokir) ÷ jam buka lapangan aktif
-- venue yang bisa dibooking.
create function private.okupansi(p_venues uuid[], p_dari date, p_sampai date)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  with venue_dihitung as (
    select v.id, v.jam_tutup - v.jam_buka as jam_per_hari
      from public.venues v
     where v.bisa_booking
       and v.jam_buka is not null and v.jam_tutup is not null
       and (p_venues is null or v.id = any(p_venues))
  ),
  kapasitas as (
    select coalesce(sum(vd.jam_per_hari), 0) * (p_sampai - p_dari + 1) as jam
      from venue_dihitung vd
      join public.courts c on c.venue_id = vd.id and c.aktif
  ),
  terisi as (
    select (
      select count(*)
        from public.booking_slots bs
        join public.bookings b on b.id = bs.booking_id
       where b.status in ('lunas', 'selesai')
         and bs.tanggal between p_dari and p_sampai
         and b.venue_id in (select vd.id from venue_dihitung vd)
    ) + (
      select coalesce(sum(sb.jam_selesai - sb.jam_mulai), 0)
        from public.slot_blocks sb
        join public.courts c on c.id = sb.court_id and c.aktif
       where sb.tanggal between p_dari and p_sampai
         and c.venue_id in (select vd.id from venue_dihitung vd)
    ) as jam
  )
  select case when k.jam > 0 then round(t.jam * 100.0 / k.jam, 1) else null end
    from kapasitas k, terisi t
$$;

-- Angka satu periode untuk kartu KPI (PRD-ADMIN AD-01, AD-20).
create function private.ringkasan_periode(p_dari date, p_sampai date, p_filter jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_venues uuid[] := private.filter_venue(p_filter);
  v_perangkat text[] := private.filter_teks(p_filter, 'perangkat');
  v_sumber text[] := private.filter_teks(p_filter, 'sumber');
  v_awal timestamptz := p_dari::timestamp at time zone 'Asia/Jakarta';
  v_akhir timestamptz := (p_sampai + 1)::timestamp at time zone 'Asia/Jakarta';
  v_kunjungan jsonb;
  v_pengunjung jsonb;
  v_booking jsonb;
  v_pemesan jsonb;
  v_pendapatan bigint;
begin
  select jsonb_build_object(
    'kunjungan', coalesce(sum(s.kunjungan) filter (
      where (v_venues is null and s.venue_id is null)
         or (v_venues is not null and s.venue_id = any(v_venues))), 0),
    'tampilan_halaman', case when v_venues is null
      then coalesce(sum(s.tampilan_halaman), 0) else null end,
    'tampilan_venue', coalesce(sum(s.tampilan_venue) filter (
      where v_venues is null or s.venue_id = any(v_venues)), 0)
  )
    into v_kunjungan
    from private.stat_kunjungan(p_dari, p_sampai) s
   where (v_perangkat is null or s.perangkat = any(v_perangkat))
     and (v_sumber is null or s.sumber = any(v_sumber));

  with pengunjung as (
    select distinct e.visitor_id
      from public.analytics_events e
     where e.terjadi_pada >= v_awal and e.terjadi_pada < v_akhir
       and e.visitor_id is not null
       and e.nama_event in ('page_view', 'search', 'filter_apply', 'venue_view', 'slot_select',
                            'checkout_start')
       and (v_venues is null or e.venue_id = any(v_venues))
       and (v_perangkat is null or e.perangkat = any(v_perangkat))
       and (v_sumber is null or coalesce(nullif(e.sumber, ''), 'Langsung') = any(v_sumber))
  )
  select jsonb_build_object(
    'pengunjung_unik', count(*),
    'pengunjung_baru', count(*) filter (where not exists (
      select 1 from public.analytics_events x
       where x.visitor_id = p.visitor_id and x.terjadi_pada < v_awal))
  )
    into v_pengunjung
    from pengunjung p;

  select jsonb_build_object(
    'booking_diajukan', count(*) filter (where b.dibuat_pada >= v_awal and b.dibuat_pada < v_akhir),
    'booking_dikonfirmasi', count(*) filter (
      where b.dikonfirmasi_pada >= v_awal and b.dikonfirmasi_pada < v_akhir),
    'booking_lunas', count(*) filter (
      where b.status in ('lunas', 'selesai')
        and b.dilunasi_pada >= v_awal and b.dilunasi_pada < v_akhir),
    'booking_hangus', count(*) filter (
      where b.status = 'hangus' and b.dibuat_pada >= v_awal and b.dibuat_pada < v_akhir),
    'booking_batal', count(*) filter (
      where b.status in ('batal', 'ditolak', 'hangus')
        and b.dibuat_pada >= v_awal and b.dibuat_pada < v_akhir),
    'waktu_respons_menit', round(avg(extract(epoch from b.dikonfirmasi_pada - b.dibuat_pada) / 60)
      filter (where b.dikonfirmasi_pada >= v_awal and b.dikonfirmasi_pada < v_akhir)::numeric, 1)
  )
    into v_booking
    from public.bookings b
   where b.sumber = 'online'
     and (v_venues is null or b.venue_id = any(v_venues))
     and (b.dibuat_pada >= v_awal or b.dikonfirmasi_pada >= v_awal or b.dilunasi_pada >= v_awal)
     and b.dibuat_pada < v_akhir;

  select coalesce((
    select sum(pa.jumlah)
      from public.payments pa
      join public.bookings b on b.id = pa.booking_id
     where b.sumber = 'online'
       and pa.dibayar_pada >= v_awal and pa.dibayar_pada < v_akhir
       and (v_venues is null or b.venue_id = any(v_venues))
  ), 0) - coalesce((
    select sum(r.jumlah)
      from public.refunds r
      join public.bookings b on b.id = r.booking_id
     where b.sumber = 'online'
       and r.status = 'selesai'
       and r.selesai_pada >= v_awal and r.selesai_pada < v_akhir
       and (v_venues is null or b.venue_id = any(v_venues))
  ), 0)
    into v_pendapatan;

  -- Pemesan (AD-20): customer dengan booking online lunas di periode ini.
  with lunas as (
    select b.customer_id, b.id
      from public.bookings b
     where b.sumber = 'online'
       and b.customer_id is not null
       and b.status in ('lunas', 'selesai')
       and b.dilunasi_pada >= v_awal and b.dilunasi_pada < v_akhir
       and (v_venues is null or b.venue_id = any(v_venues))
  ),
  per_pemesan as (
    select l.customer_id, count(*) as jumlah
      from lunas l
     group by l.customer_id
  )
  select jsonb_build_object(
    'pemesan_unik', count(*),
    'pemesan_baru', count(*) filter (where not exists (
      select 1 from public.bookings x
       where x.customer_id = pp.customer_id
         and x.status in ('lunas', 'selesai')
         and x.dilunasi_pada < v_awal)),
    'rata_booking_per_pemesan', case when count(*) > 0
      then round(sum(pp.jumlah)::numeric / count(*), 2) else null end
  )
    into v_pemesan
    from per_pemesan pp;

  return v_kunjungan || v_pengunjung || v_booking || v_pemesan || jsonb_build_object(
    'pendapatan', v_pendapatan,
    'konversi', case when (v_kunjungan ->> 'kunjungan')::numeric > 0
      then round((v_booking ->> 'booking_lunas')::numeric * 100
                 / (v_kunjungan ->> 'kunjungan')::numeric, 2)
      else null end,
    'rata_nilai_booking', case when (v_booking ->> 'booking_lunas')::numeric > 0
      then round(v_pendapatan / (v_booking ->> 'booking_lunas')::numeric) else null end,
    'okupansi', private.okupansi(v_venues, p_dari, p_sampai)
  );
end;
$$;

-- Tren per hari/minggu/bulan (AD-02, AD-10, AD-11).
create function private.tren(p_dari date, p_sampai date, p_satuan text, p_filter jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_venues uuid[] := private.filter_venue(p_filter);
  v_perangkat text[] := private.filter_teks(p_filter, 'perangkat');
  v_sumber text[] := private.filter_teks(p_filter, 'sumber');
  v_awal timestamptz := p_dari::timestamp at time zone 'Asia/Jakarta';
  v_akhir timestamptz := (p_sampai + 1)::timestamp at time zone 'Asia/Jakarta';
  v_trunc text := case p_satuan when 'minggu' then 'week' when 'bulan' then 'month' else 'day' end;
  v_hasil jsonb;
begin
  with periode as (
    select distinct greatest(date_trunc(v_trunc, d)::date, p_dari) as mulai
      from generate_series(p_dari, p_sampai, interval '1 day') d
  ),
  kunjungan as (
    select greatest(date_trunc(v_trunc, s.tanggal::timestamp)::date, p_dari) as mulai,
           sum(s.kunjungan) filter (
             where (v_venues is null and s.venue_id is null)
                or (v_venues is not null and s.venue_id = any(v_venues))) as kunjungan,
           sum(s.tampilan_halaman) as tampilan_halaman,
           sum(s.tampilan_venue) filter (where v_venues is null or s.venue_id = any(v_venues))
             as tampilan_venue
      from private.stat_kunjungan(p_dari, p_sampai) s
     where (v_perangkat is null or s.perangkat = any(v_perangkat))
       and (v_sumber is null or s.sumber = any(v_sumber))
     group by 1
  ),
  event_pengunjung as (
    select greatest(date_trunc(v_trunc, (e.terjadi_pada at time zone 'Asia/Jakarta'))::date,
                    p_dari) as mulai,
           e.visitor_id
      from public.analytics_events e
     where e.terjadi_pada >= v_awal and e.terjadi_pada < v_akhir
       and e.visitor_id is not null
       and e.nama_event in ('page_view', 'search', 'filter_apply', 'venue_view', 'slot_select',
                            'checkout_start')
       and (v_venues is null or e.venue_id = any(v_venues))
       and (v_perangkat is null or e.perangkat = any(v_perangkat))
       and (v_sumber is null or coalesce(nullif(e.sumber, ''), 'Langsung') = any(v_sumber))
     group by 1, 2
  ),
  pertama as (
    select x.visitor_id,
           (min(x.terjadi_pada) at time zone 'Asia/Jakarta')::date as tanggal
      from public.analytics_events x
     where x.visitor_id in (select ep.visitor_id from event_pengunjung ep)
     group by x.visitor_id
  ),
  pengunjung as (
    select ep.mulai,
           count(*) as pengunjung_unik,
           count(*) filter (
             where greatest(date_trunc(v_trunc, pt.tanggal::timestamp)::date, p_dari) = ep.mulai
               and pt.tanggal >= p_dari) as pengunjung_baru
      from event_pengunjung ep
      join pertama pt on pt.visitor_id = ep.visitor_id
     group by ep.mulai
  ),
  booking as (
    select greatest(date_trunc(v_trunc, (b.dilunasi_pada at time zone 'Asia/Jakarta'))::date,
                    p_dari) as mulai,
           count(*) as booking_lunas
      from public.bookings b
     where b.sumber = 'online'
       and b.status in ('lunas', 'selesai')
       and b.dilunasi_pada >= v_awal and b.dilunasi_pada < v_akhir
       and (v_venues is null or b.venue_id = any(v_venues))
     group by 1
  ),
  bayar as (
    select greatest(date_trunc(v_trunc, (pa.dibayar_pada at time zone 'Asia/Jakarta'))::date,
                    p_dari) as mulai,
           sum(pa.jumlah) as pendapatan
      from public.payments pa
      join public.bookings b on b.id = pa.booking_id
     where b.sumber = 'online'
       and pa.dibayar_pada >= v_awal and pa.dibayar_pada < v_akhir
       and (v_venues is null or b.venue_id = any(v_venues))
     group by 1
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'mulai', pr.mulai,
           'kunjungan', coalesce(k.kunjungan, 0),
           'tampilan_halaman', coalesce(k.tampilan_halaman, 0),
           'tampilan_venue', coalesce(k.tampilan_venue, 0),
           'pengunjung_unik', coalesce(pg.pengunjung_unik, 0),
           'pengunjung_baru', coalesce(pg.pengunjung_baru, 0),
           'pengunjung_kembali', coalesce(pg.pengunjung_unik - pg.pengunjung_baru, 0),
           'booking_lunas', coalesce(bk.booking_lunas, 0),
           'pendapatan', coalesce(byr.pendapatan, 0)
         ) order by pr.mulai), '[]'::jsonb)
    into v_hasil
    from periode pr
    left join kunjungan k on k.mulai = pr.mulai
    left join pengunjung pg on pg.mulai = pr.mulai
    left join booking bk on bk.mulai = pr.mulai
    left join bayar byr on byr.mulai = pr.mulai;

  return v_hasil;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC publik untuk halaman admin
-- -----------------------------------------------------------------------------

-- Kartu KPI periode ini + periode sebelumnya yang sama panjang + tren harian (AD-01, AD-02).
create function public.admin_summary(p_dari date, p_sampai date, p_filter jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_panjang integer := p_sampai - p_dari + 1;
  v_dari_lalu date := p_dari - v_panjang;
  v_sampai_lalu date := p_dari - 1;
begin
  perform private.wajib_staf_admin();
  perform private.cek_rentang(p_dari, p_sampai);
  return jsonb_build_object(
    'periode', jsonb_build_object('dari', p_dari, 'sampai', p_sampai),
    'periode_sebelumnya', jsonb_build_object('dari', v_dari_lalu, 'sampai', v_sampai_lalu),
    'saat_ini', private.ringkasan_periode(p_dari, p_sampai, coalesce(p_filter, '{}'::jsonb)),
    'sebelumnya', private.ringkasan_periode(v_dari_lalu, v_sampai_lalu, coalesce(p_filter, '{}'::jsonb)),
    'tren', private.tren(p_dari, p_sampai, 'hari', coalesce(p_filter, '{}'::jsonb))
  );
end;
$$;

create function public.admin_trend(
  p_dari date,
  p_sampai date,
  p_satuan text default 'hari',
  p_filter jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.wajib_staf_admin();
  perform private.cek_rentang(p_dari, p_sampai);
  if p_satuan not in ('hari', 'minggu', 'bulan') then
    raise exception 'SATUAN_TIDAK_VALID' using detail = 'Pilih hari, minggu, atau bulan.';
  end if;
  return private.tren(p_dari, p_sampai, p_satuan, coalesce(p_filter, '{}'::jsonb));
end;
$$;

-- Rincian pengunjung per dimensi (AD-12 sampai AD-15, AD-17, AD-19).
create function public.admin_visitor_breakdown(
  p_dari date,
  p_sampai date,
  p_dimensi text,
  p_filter jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_filter jsonb := coalesce(p_filter, '{}'::jsonb);
  v_venues uuid[] := private.filter_venue(v_filter);
  v_perangkat text[] := private.filter_teks(v_filter, 'perangkat');
  v_sumber text[] := private.filter_teks(v_filter, 'sumber');
  v_awal timestamptz := p_dari::timestamp at time zone 'Asia/Jakarta';
  v_akhir timestamptz := (p_sampai + 1)::timestamp at time zone 'Asia/Jakarta';
  v_hasil jsonb;
begin
  perform private.wajib_staf_admin();
  perform private.cek_rentang(p_dari, p_sampai);

  if p_dimensi in ('sumber', 'perangkat') then
    with stat as (
      select case p_dimensi when 'sumber' then s.sumber else coalesce(s.perangkat, 'tidak diketahui') end
               as kunci,
             sum(s.kunjungan) filter (
               where (v_venues is null and s.venue_id is null)
                  or (v_venues is not null and s.venue_id = any(v_venues))) as kunjungan,
             sum(s.booking_lunas) filter (where v_venues is null or s.venue_id = any(v_venues))
               as booking_lunas
        from private.stat_kunjungan(p_dari, p_sampai) s
       where (v_perangkat is null or s.perangkat = any(v_perangkat))
         and (v_sumber is null or s.sumber = any(v_sumber))
       group by 1
    ),
    pengunjung as (
      select case p_dimensi when 'sumber' then coalesce(nullif(e.sumber, ''), 'Langsung')
                            else coalesce(e.perangkat, 'tidak diketahui') end as kunci,
             count(distinct e.visitor_id) as pengunjung
        from public.analytics_events e
       where e.terjadi_pada >= v_awal and e.terjadi_pada < v_akhir
         and e.visitor_id is not null
         and e.nama_event in ('page_view', 'search', 'filter_apply', 'venue_view', 'slot_select',
                              'checkout_start')
         and (v_venues is null or e.venue_id = any(v_venues))
         and (v_perangkat is null or e.perangkat = any(v_perangkat))
         and (v_sumber is null or coalesce(nullif(e.sumber, ''), 'Langsung') = any(v_sumber))
       group by 1
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'kunci', st.kunci,
             'kunjungan', coalesce(st.kunjungan, 0),
             'pengunjung', coalesce(pg.pengunjung, 0),
             'booking_lunas', coalesce(st.booking_lunas, 0),
             'konversi', case when coalesce(st.kunjungan, 0) > 0
               then round(coalesce(st.booking_lunas, 0) * 100.0 / st.kunjungan, 2) else null end
           ) order by coalesce(st.kunjungan, 0) desc, st.kunci), '[]'::jsonb)
      into v_hasil
      from stat st
      left join pengunjung pg on pg.kunci = st.kunci
     where coalesce(st.kunjungan, 0) > 0 or coalesce(st.booking_lunas, 0) > 0;

  elsif p_dimensi = 'halaman' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'kunci', h.path, 'tampilan', h.tampilan, 'pengunjung', h.pengunjung
           ) order by h.tampilan desc, h.path), '[]'::jsonb)
      into v_hasil
      from (
        select coalesce(e.path, '/') as path, count(*) as tampilan,
               count(distinct e.visitor_id) as pengunjung
          from public.analytics_events e
         where e.terjadi_pada >= v_awal and e.terjadi_pada < v_akhir
           and e.nama_event = 'page_view'
           and (v_perangkat is null or e.perangkat = any(v_perangkat))
           and (v_sumber is null or coalesce(nullif(e.sumber, ''), 'Langsung') = any(v_sumber))
         group by 1
         order by 2 desc, 1
         limit 10
      ) h;

  elsif p_dimensi = 'venue' then
    with tampilan as (
      select s.venue_id, sum(s.tampilan_venue) as tampilan_venue
        from private.stat_kunjungan(p_dari, p_sampai) s
       where s.venue_id is not null
         and (v_perangkat is null or s.perangkat = any(v_perangkat))
         and (v_sumber is null or s.sumber = any(v_sumber))
       group by 1
    ),
    lunas as (
      select b.venue_id, count(*) as booking_lunas
        from public.bookings b
       where b.sumber = 'online'
         and b.status in ('lunas', 'selesai')
         and b.dilunasi_pada >= v_awal and b.dilunasi_pada < v_akhir
       group by 1
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'kunci', v.id,
             'label', v.nama,
             'slug', v.slug,
             'kecamatan', v.kecamatan,
             'tampilan_venue', coalesce(t.tampilan_venue, 0),
             'booking_lunas', coalesce(l.booking_lunas, 0),
             'konversi', case when coalesce(t.tampilan_venue, 0) > 0
               then round(coalesce(l.booking_lunas, 0) * 100.0 / t.tampilan_venue, 2) else null end
           ) order by coalesce(t.tampilan_venue, 0) desc, v.nama), '[]'::jsonb)
      into v_hasil
      from public.venues v
      left join tampilan t on t.venue_id = v.id
      left join lunas l on l.venue_id = v.id
     where v.status <> 'draf'
       and (v_venues is null or v.id = any(v_venues))
       and (coalesce(t.tampilan_venue, 0) > 0 or coalesce(l.booking_lunas, 0) > 0);

  elsif p_dimensi in ('kota', 'pencarian') then
    select coalesce(jsonb_agg(jsonb_build_object('kunci', k.kunci, 'jumlah', k.jumlah)
             order by k.jumlah desc, k.kunci), '[]'::jsonb)
      into v_hasil
      from (
        select case p_dimensi
                 when 'kota' then coalesce(nullif(e.kota, ''), 'Tidak diketahui')
                 else coalesce(nullif(e.properti ->> 'kecamatan', ''), 'Semua kecamatan')
               end as kunci,
               case p_dimensi when 'kota' then count(distinct e.session_id) else count(*) end as jumlah
          from public.analytics_events e
         where e.terjadi_pada >= v_awal and e.terjadi_pada < v_akhir
           and e.nama_event = case p_dimensi when 'kota' then 'page_view' else 'search' end
           and (v_perangkat is null or e.perangkat = any(v_perangkat))
           and (v_sumber is null or coalesce(nullif(e.sumber, ''), 'Langsung') = any(v_sumber))
         group by 1
         order by 2 desc, 1
         limit 10
      ) k;

  else
    raise exception 'DIMENSI_TIDAK_VALID' using detail = p_dimensi;
  end if;

  return v_hasil;
end;
$$;

-- Corong booking (AD-16): empat langkah pertama dari sesi (berurutan), sisanya dari tabel booking.
create function public.admin_funnel(p_dari date, p_sampai date, p_filter jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_filter jsonb := coalesce(p_filter, '{}'::jsonb);
  v_venues uuid[] := private.filter_venue(v_filter);
  v_perangkat text[] := private.filter_teks(v_filter, 'perangkat');
  v_sumber text[] := private.filter_teks(v_filter, 'sumber');
  v_awal timestamptz := p_dari::timestamp at time zone 'Asia/Jakarta';
  v_akhir timestamptz := (p_sampai + 1)::timestamp at time zone 'Asia/Jakarta';
  v_sesi jsonb;
  v_booking jsonb;
begin
  perform private.wajib_staf_admin();
  perform private.cek_rentang(p_dari, p_sampai);

  with per_sesi as (
    select e.session_id,
           bool_or(e.nama_event = 'venue_view'
                   and (v_venues is null or e.venue_id = any(v_venues))) as lihat_venue,
           bool_or(e.nama_event = 'slot_select'
                   and (v_venues is null or e.venue_id = any(v_venues))) as pilih_jam,
           bool_or(e.nama_event = 'checkout_start'
                   and (v_venues is null or e.venue_id = any(v_venues))) as isi_data
      from public.analytics_events e
     where e.terjadi_pada >= v_awal and e.terjadi_pada < v_akhir
       and e.session_id is not null
       and e.nama_event in ('page_view', 'search', 'filter_apply', 'venue_view', 'slot_select',
                            'checkout_start')
       and (v_perangkat is null or e.perangkat = any(v_perangkat))
       and (v_sumber is null or coalesce(nullif(e.sumber, ''), 'Langsung') = any(v_sumber))
     group by e.session_id
  )
  select jsonb_build_object(
    'kunjungan', count(*),
    'lihat_venue', count(*) filter (where lihat_venue),
    'pilih_jam', count(*) filter (where lihat_venue and pilih_jam),
    'isi_data', count(*) filter (where lihat_venue and pilih_jam and isi_data)
  )
    into v_sesi
    from per_sesi;

  select jsonb_build_object(
    'booking_diajukan', count(*),
    'wa_dibuka', count(*) filter (where b.wa_dibuka_pada is not null),
    'dikonfirmasi', count(*) filter (where b.dikonfirmasi_pada is not null),
    'lunas', count(*) filter (where b.status in ('lunas', 'selesai'))
  )
    into v_booking
    from public.bookings b
   where b.sumber = 'online'
     and b.dibuat_pada >= v_awal and b.dibuat_pada < v_akhir
     and (v_venues is null or b.venue_id = any(v_venues));

  return jsonb_build_array(
    jsonb_build_object('langkah', 'kunjungan', 'jumlah', v_sesi -> 'kunjungan'),
    jsonb_build_object('langkah', 'lihat_venue', 'jumlah', v_sesi -> 'lihat_venue'),
    jsonb_build_object('langkah', 'pilih_jam', 'jumlah', v_sesi -> 'pilih_jam'),
    jsonb_build_object('langkah', 'isi_data', 'jumlah', v_sesi -> 'isi_data'),
    jsonb_build_object('langkah', 'booking_diajukan', 'jumlah', v_booking -> 'booking_diajukan'),
    jsonb_build_object('langkah', 'wa_dibuka', 'jumlah', v_booking -> 'wa_dibuka'),
    jsonb_build_object('langkah', 'dikonfirmasi', 'jumlah', v_booking -> 'dikonfirmasi'),
    jsonb_build_object('langkah', 'lunas', 'jumlah', v_booking -> 'lunas')
  );
end;
$$;

-- Heatmap hari × jam (AD-18 kunjungan, AD-22 booking). hari: 1 = Senin … 7 = Minggu.
create function public.admin_heatmap(
  p_dari date,
  p_sampai date,
  p_jenis text,
  p_filter jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_filter jsonb := coalesce(p_filter, '{}'::jsonb);
  v_venues uuid[] := private.filter_venue(v_filter);
  v_perangkat text[] := private.filter_teks(v_filter, 'perangkat');
  v_sumber text[] := private.filter_teks(v_filter, 'sumber');
  v_awal timestamptz := p_dari::timestamp at time zone 'Asia/Jakarta';
  v_akhir timestamptz := (p_sampai + 1)::timestamp at time zone 'Asia/Jakarta';
  v_hasil jsonb;
begin
  perform private.wajib_staf_admin();
  perform private.cek_rentang(p_dari, p_sampai);

  if p_jenis = 'kunjungan' then
    select coalesce(jsonb_agg(jsonb_build_object('hari', h.hari, 'jam', h.jam, 'nilai', h.nilai)
             order by h.hari, h.jam), '[]'::jsonb)
      into v_hasil
      from (
        select extract(isodow from s.mulai)::int as hari, extract(hour from s.mulai)::int as jam,
               count(*) as nilai
          from (
            select min(e.terjadi_pada at time zone 'Asia/Jakarta') as mulai
              from public.analytics_events e
             where e.terjadi_pada >= v_awal and e.terjadi_pada < v_akhir
               and e.session_id is not null
               and e.nama_event = 'page_view'
               and (v_perangkat is null or e.perangkat = any(v_perangkat))
               and (v_sumber is null or coalesce(nullif(e.sumber, ''), 'Langsung') = any(v_sumber))
             group by e.session_id
          ) s
         group by 1, 2
      ) h;
  elsif p_jenis = 'booking' then
    select coalesce(jsonb_agg(jsonb_build_object('hari', h.hari, 'jam', h.jam, 'nilai', h.nilai)
             order by h.hari, h.jam), '[]'::jsonb)
      into v_hasil
      from (
        select extract(isodow from bs.tanggal)::int as hari, bs.jam::int as jam, count(*) as nilai
          from public.booking_slots bs
          join public.bookings b on b.id = bs.booking_id
         where b.status in ('lunas', 'selesai')
           and bs.tanggal between p_dari and p_sampai
           and (v_venues is null or b.venue_id = any(v_venues))
         group by 1, 2
      ) h;
  else
    raise exception 'JENIS_TIDAK_VALID' using detail = p_jenis;
  end if;
  return v_hasil;
end;
$$;

-- Ringkasan pemesan + pemesan baru vs kembali per periode (AD-20, desain 6.3).
create function public.admin_customer_summary(
  p_dari date,
  p_sampai date,
  p_satuan text default 'minggu',
  p_filter jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_filter jsonb := coalesce(p_filter, '{}'::jsonb);
  v_venues uuid[] := private.filter_venue(v_filter);
  v_panjang integer := p_sampai - p_dari + 1;
  v_awal timestamptz := p_dari::timestamp at time zone 'Asia/Jakarta';
  v_akhir timestamptz := (p_sampai + 1)::timestamp at time zone 'Asia/Jakarta';
  v_trunc text := case p_satuan when 'hari' then 'day' when 'bulan' then 'month' else 'week' end;
  v_tren jsonb;
begin
  perform private.wajib_staf_admin();
  perform private.cek_rentang(p_dari, p_sampai);

  with pertama as (
    select b.customer_id, min(b.dilunasi_pada) as pertama_pada
      from public.bookings b
     where b.sumber = 'online' and b.customer_id is not null
       and b.status in ('lunas', 'selesai')
     group by b.customer_id
  ),
  lunas as (
    select greatest(date_trunc(v_trunc, (b.dilunasi_pada at time zone 'Asia/Jakarta'))::date,
                    p_dari) as mulai,
           b.customer_id,
           pt.pertama_pada
      from public.bookings b
      join pertama pt on pt.customer_id = b.customer_id
     where b.sumber = 'online'
       and b.status in ('lunas', 'selesai')
       and b.dilunasi_pada >= v_awal and b.dilunasi_pada < v_akhir
       and (v_venues is null or b.venue_id = any(v_venues))
     group by 1, 2, 3
  ),
  periode as (
    select distinct greatest(date_trunc(v_trunc, d)::date, p_dari) as mulai
      from generate_series(p_dari, p_sampai, interval '1 day') d
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'mulai', pr.mulai,
           'baru', coalesce(x.baru, 0),
           'kembali', coalesce(x.kembali, 0)
         ) order by pr.mulai), '[]'::jsonb)
    into v_tren
    from periode pr
    left join (
      select l.mulai,
             count(*) filter (where greatest(date_trunc(v_trunc,
               (l.pertama_pada at time zone 'Asia/Jakarta'))::date, p_dari) = l.mulai
               and l.pertama_pada >= v_awal) as baru,
             count(*) filter (where not (greatest(date_trunc(v_trunc,
               (l.pertama_pada at time zone 'Asia/Jakarta'))::date, p_dari) = l.mulai
               and l.pertama_pada >= v_awal)) as kembali
        from lunas l
       group by l.mulai
    ) x on x.mulai = pr.mulai;

  return jsonb_build_object(
    'saat_ini', private.ringkasan_periode(p_dari, p_sampai, v_filter),
    'sebelumnya', private.ringkasan_periode(p_dari - v_panjang, p_dari - 1, v_filter),
    'tren', v_tren
  );
end;
$$;

-- Booking per venue (AD-21): booking lunas, jam terjual, pendapatan, okupansi, pembatalan.
create function public.admin_venue_performance(
  p_dari date,
  p_sampai date,
  p_filter jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_venues uuid[] := private.filter_venue(coalesce(p_filter, '{}'::jsonb));
  v_awal timestamptz := p_dari::timestamp at time zone 'Asia/Jakarta';
  v_akhir timestamptz := (p_sampai + 1)::timestamp at time zone 'Asia/Jakarta';
  v_hasil jsonb;
begin
  perform private.wajib_staf_admin();
  perform private.cek_rentang(p_dari, p_sampai);

  with agregat as (
    select b.venue_id,
           count(*) filter (where b.sumber = 'online' and b.status in ('lunas', 'selesai')
                            and b.dilunasi_pada >= v_awal and b.dilunasi_pada < v_akhir)
             as booking_lunas,
           count(*) filter (where b.sumber = 'walk_in' and b.status in ('lunas', 'selesai')
                            and b.tanggal between p_dari and p_sampai) as walk_in,
           count(*) filter (where b.status in ('batal', 'ditolak', 'hangus')
                            and b.dibuat_pada >= v_awal and b.dibuat_pada < v_akhir) as pembatalan
      from public.bookings b
     group by b.venue_id
  ),
  jam as (
    select b.venue_id, count(*) as jam_terjual
      from public.booking_slots bs
      join public.bookings b on b.id = bs.booking_id
     where b.status in ('lunas', 'selesai')
       and bs.tanggal between p_dari and p_sampai
     group by b.venue_id
  ),
  uang as (
    select b.venue_id, sum(pa.jumlah) as pendapatan
      from public.payments pa
      join public.bookings b on b.id = pa.booking_id
     where b.sumber = 'online'
       and pa.dibayar_pada >= v_awal and pa.dibayar_pada < v_akhir
     group by b.venue_id
  ),
  refund as (
    select b.venue_id, sum(r.jumlah) as jumlah
      from public.refunds r
      join public.bookings b on b.id = r.booking_id
     where r.status = 'selesai'
       and r.selesai_pada >= v_awal and r.selesai_pada < v_akhir
     group by b.venue_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'venue_id', v.id,
           'nama', v.nama,
           'slug', v.slug,
           'kecamatan', v.kecamatan,
           'booking_lunas', coalesce(a.booking_lunas, 0),
           'walk_in', coalesce(a.walk_in, 0),
           'jam_terjual', coalesce(j.jam_terjual, 0),
           'pendapatan', coalesce(u.pendapatan, 0) - coalesce(r.jumlah, 0),
           'okupansi', private.okupansi(array[v.id], p_dari, p_sampai),
           'pembatalan', coalesce(a.pembatalan, 0)
         ) order by coalesce(u.pendapatan, 0) desc, coalesce(a.booking_lunas, 0) desc, v.nama),
         '[]'::jsonb)
    into v_hasil
    from public.venues v
    left join agregat a on a.venue_id = v.id
    left join jam j on j.venue_id = v.id
    left join uang u on u.venue_id = v.id
    left join refund r on r.venue_id = v.id
   where (v_venues is null or v.id = any(v_venues))
     and (v.bisa_booking or coalesce(a.booking_lunas, 0) + coalesce(a.walk_in, 0)
          + coalesce(a.pembatalan, 0) > 0);

  return v_hasil;
end;
$$;

-- -----------------------------------------------------------------------------
-- Pemesan (AD-23 sampai AD-25)
-- -----------------------------------------------------------------------------

create function private.samarkan_email(p_email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_email is null or position('@' in p_email) = 0 then null
    else left(p_email, least(2, position('@' in p_email) - 1)) || '••••'
         || substr(p_email, position('@' in p_email))
  end
$$;

-- Statistik per pemesan. security_invoker: hanya admin yang bisa membaca customers (RLS).
create view public.customer_stats
with (security_invoker = true)
as
select
  c.id,
  c.nama,
  c.no_wa,
  c.email,
  c.user_id is not null as punya_akun,
  c.dihapus_pada,
  c.dibuat_pada,
  coalesce(s.booking_total, 0) as booking_total,
  coalesce(s.booking_lunas, 0) as booking_lunas,
  coalesce(s.total_bayar, 0) - coalesce(s.total_refund, 0) as total_belanja,
  s.booking_pertama,
  s.booking_terakhir,
  coalesce(s.venue_ids, '{}'::uuid[]) as venue_ids
from public.customers c
left join lateral (
  select
    count(*) as booking_total,
    count(*) filter (where b.status in ('lunas', 'selesai')) as booking_lunas,
    (select coalesce(sum(pa.jumlah), 0) from public.payments pa
      join public.bookings b2 on b2.id = pa.booking_id where b2.customer_id = c.id) as total_bayar,
    (select coalesce(sum(r.jumlah), 0) from public.refunds r
      join public.bookings b3 on b3.id = r.booking_id
     where b3.customer_id = c.id and r.status = 'selesai') as total_refund,
    min(b.dibuat_pada) filter (where b.status in ('lunas', 'selesai')) as booking_pertama,
    max(b.dibuat_pada) filter (where b.status in ('lunas', 'selesai')) as booking_terakhir,
    array_agg(distinct b.venue_id) as venue_ids
  from public.bookings b
  where b.customer_id = c.id
) s on true;

revoke all on public.customer_stats from anon;
grant select on public.customer_stats to authenticated, service_role;

-- Daftar pemesan (AD-23). WA dan email selalu disamarkan; lihat penuh lewat admin_lihat_kontak.
create function public.admin_customers(
  p_cari text default null,
  p_venue uuid default null,
  p_urut text default 'terakhir',
  p_batas integer default 25,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cari text := nullif(trim(coalesce(p_cari, '')), '');
  v_digit text := nullif(regexp_replace(coalesce(p_cari, ''), '[^0-9]', '', 'g'), '');
  v_batas integer := least(greatest(coalesce(p_batas, 25), 1), 100);
  v_total integer;
  v_baris jsonb;
begin
  perform private.wajib_staf_admin();
  if v_digit is not null and left(v_digit, 1) = '0' then
    v_digit := '62' || substr(v_digit, 2);
  end if;

  with dasar as (
    select cs.*
      from public.customer_stats cs
     where (p_venue is null or p_venue = any(cs.venue_ids))
       and (v_cari is null
            or cs.nama ilike '%' || v_cari || '%'
            or (v_digit is not null and length(v_digit) >= 4 and cs.no_wa like '%' || v_digit || '%'))
  )
  select (select count(*) from dasar),
         coalesce(jsonb_agg(jsonb_build_object(
           'id', d.id,
           'nama', coalesce(d.nama, '(data dihapus)'),
           'wa_samaran', private.samarkan_wa(d.no_wa),
           'email_samaran', private.samarkan_email(d.email),
           'punya_akun', d.punya_akun,
           'dihapus', d.dihapus_pada is not null,
           'booking_total', d.booking_total,
           'booking_lunas', d.booking_lunas,
           'total_belanja', d.total_belanja,
           'booking_pertama', d.booking_pertama,
           'booking_terakhir', d.booking_terakhir
         ) order by d.urutan), '[]'::jsonb)
    into v_total, v_baris
    from (
      select dasar.*,
             row_number() over (order by
               case when p_urut = 'belanja' then dasar.total_belanja end desc nulls last,
               case when p_urut = 'booking' then dasar.booking_lunas end desc nulls last,
               case when p_urut = 'nama' then dasar.nama end asc nulls last,
               dasar.booking_terakhir desc nulls last,
               dasar.dibuat_pada desc,
               dasar.id) as urutan
        from dasar
       order by urutan
       limit v_batas offset greatest(coalesce(p_offset, 0), 0)
    ) d;

  return jsonb_build_object('total', v_total, 'baris', v_baris);
end;
$$;

-- Detail pemesan (AD-24): profil, riwayat booking, jalur kunjungan terakhir.
create function public.admin_customer_detail(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profil jsonb;
  v_booking jsonb;
  v_jalur jsonb;
begin
  perform private.wajib_staf_admin();

  select jsonb_build_object(
    'id', cs.id,
    'nama', coalesce(cs.nama, '(data dihapus)'),
    'wa_samaran', private.samarkan_wa(cs.no_wa),
    'email_samaran', private.samarkan_email(cs.email),
    'punya_akun', cs.punya_akun,
    'dihapus_pada', cs.dihapus_pada,
    'dibuat_pada', cs.dibuat_pada,
    'booking_total', cs.booking_total,
    'booking_lunas', cs.booking_lunas,
    'total_belanja', cs.total_belanja,
    'booking_pertama', cs.booking_pertama,
    'booking_terakhir', cs.booking_terakhir
  )
    into v_profil
    from public.customer_stats cs
   where cs.id = p_id;
  if v_profil is null then
    raise exception 'PEMESAN_TIDAK_DITEMUKAN' using detail = 'Data pemesan tidak ditemukan.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'kode', b.kode, 'venue', v.nama, 'lapangan', c.nama, 'tanggal', b.tanggal,
           'jam_mulai', b.jam_mulai, 'durasi_jam', b.durasi_jam, 'status', b.status,
           'total', b.total, 'dibuat_pada', b.dibuat_pada
         ) order by b.dibuat_pada desc), '[]'::jsonb)
    into v_booking
    from public.bookings b
    join public.venues v on v.id = b.venue_id
    join public.courts c on c.id = b.court_id
   where b.customer_id = p_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'waktu', j.terjadi_pada, 'event', j.nama_event, 'path', j.path, 'venue', j.venue,
           'sumber', j.sumber, 'perangkat', j.perangkat
         ) order by j.terjadi_pada desc), '[]'::jsonb)
    into v_jalur
    from (
      select e.terjadi_pada, e.nama_event, e.path, v.nama as venue, e.sumber, e.perangkat
        from public.analytics_events e
        left join public.venues v on v.id = e.venue_id
       where e.customer_id = p_id
          or e.visitor_id in (
            select b.visitor_id from public.bookings b
             where b.customer_id = p_id and b.visitor_id is not null)
       order by e.terjadi_pada desc
       limit 40
    ) j;

  return jsonb_build_object('profil', v_profil, 'booking', v_booking, 'jalur', v_jalur);
end;
$$;

-- Lihat WA/email penuh (admin saja), selalu tercatat di log.
create function public.admin_lihat_kontak(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hasil jsonb;
begin
  perform private.wajib_admin();
  select jsonb_build_object('no_wa', c.no_wa, 'email', c.email)
    into v_hasil
    from public.customers c
   where c.id = p_id;
  if v_hasil is null then
    raise exception 'PEMESAN_TIDAK_DITEMUKAN' using detail = 'Data pemesan tidak ditemukan.';
  end if;
  perform private.tulis_log('lihat_data_pribadi', 'customers', p_id::text, null,
                            jsonb_build_object('kolom', jsonb_build_array('no_wa', 'email')));
  return v_hasil;
end;
$$;

-- Hapus data pribadi pemesan (AD-25): booking tetap ada untuk laporan keuangan.
create function public.admin_hapus_data_pemesan(p_id uuid, p_alasan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.wajib_admin();
  if coalesce(length(trim(p_alasan)), 0) < 3 then
    raise exception 'ALASAN_WAJIB' using detail = 'Isi alasan penghapusan (mis. permintaan pemesan).';
  end if;
  update public.customers
     set nama = null, no_wa = null, email = null, dihapus_pada = now()
   where id = p_id and dihapus_pada is null;
  if not found then
    raise exception 'PEMESAN_TIDAK_DITEMUKAN' using detail = 'Data pemesan tidak ditemukan atau sudah dihapus.';
  end if;
  perform private.tulis_log('hapus_data_pribadi', 'customers', p_id::text, null,
                            jsonb_build_object('alasan', left(trim(p_alasan), 300)));
end;
$$;

-- -----------------------------------------------------------------------------
-- Izin
-- -----------------------------------------------------------------------------

revoke all on function private.statistik_harian(date, date) from public, anon, authenticated;
revoke all on function private.stat_kunjungan(date, date) from public, anon, authenticated;
revoke all on function private.okupansi(uuid[], date, date) from public, anon, authenticated;
revoke all on function private.ringkasan_periode(date, date, jsonb) from public, anon, authenticated;
revoke all on function private.tren(date, date, text, jsonb) from public, anon, authenticated;
revoke all on function private.filter_venue(jsonb) from public, anon, authenticated;
revoke all on function private.filter_teks(jsonb, text) from public, anon, authenticated;
revoke all on function private.cek_rentang(date, date) from public, anon, authenticated;
revoke all on function private.wajib_staf_admin() from public, anon, authenticated;
revoke all on function private.wajib_admin() from public, anon, authenticated;
revoke all on function private.samarkan_email(text) from public, anon, authenticated;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.admin_summary(date, date, jsonb)',
    'public.admin_trend(date, date, text, jsonb)',
    'public.admin_visitor_breakdown(date, date, text, jsonb)',
    'public.admin_funnel(date, date, jsonb)',
    'public.admin_heatmap(date, date, text, jsonb)',
    'public.admin_customer_summary(date, date, text, jsonb)',
    'public.admin_venue_performance(date, date, jsonb)',
    'public.admin_customers(text, uuid, text, integer, integer)',
    'public.admin_customer_detail(uuid)',
    'public.admin_lihat_kontak(uuid)',
    'public.admin_hapus_data_pemesan(uuid, text)'
  ]
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end;
$$;
