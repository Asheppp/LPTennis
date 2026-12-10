-- =============================================================================
-- RPC operasional admin (PROMPT-SUPABASE Tahap 6, PRD-ADMIN §6.4, PROMPT-BOOKING-WA bagian 4).
-- Antrian semua venue, booking, pembayaran & refund, venue unggulan, pengajuan venue, akun,
-- log aktivitas, dan angka "Perlu perhatian". Semua memeriksa peran di dalam fungsi.
-- Undangan email mitra dikirim dari server (Auth Admin API), bukan dari database.
-- =============================================================================

-- Antrian konfirmasi semua venue (AD-29) -------------------------------------------------------
create function public.admin_antrian(p_venue uuid default null)
returns table (
  kode text,
  venue_id uuid,
  venue_nama text,
  venue_slug text,
  pemesan_nama text,
  no_wa text,
  court_nama text,
  tanggal date,
  jam_mulai smallint,
  durasi_jam smallint,
  total integer,
  status text,
  ditahan_sampai timestamptz,
  wa_dibuka_pada timestamptz,
  dibuat_pada timestamptz,
  bayar_di_tempat boolean
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.wajib_admin();
  perform private.lepas_yang_kedaluwarsa(null, null);

  return query
  select b.kode, v.id, v.nama, v.slug, cu.nama, cu.no_wa, c.nama, b.tanggal, b.jam_mulai,
         b.durasi_jam, b.total, b.status, b.ditahan_sampai, b.wa_dibuka_pada, b.dibuat_pada,
         b.bayar_di_tempat
    from public.bookings b
    join public.venues v on v.id = b.venue_id
    join public.customers cu on cu.id = b.customer_id
    join public.courts c on c.id = b.court_id
   where b.status in ('menunggu_konfirmasi', 'menunggu_bayar')
     and (p_venue is null or b.venue_id = p_venue)
   order by b.ditahan_sampai nulls last, b.dibuat_pada;
end;
$$;

-- Angka sidebar dan panel "Perlu perhatian" (AD-03, AD-04) ------------------------------------
create function public.admin_perhatian()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hasil jsonb;
begin
  perform private.wajib_staf_admin();
  perform private.lepas_yang_kedaluwarsa(null, null);

  select jsonb_build_object(
    'menunggu_konfirmasi', (select count(*) from public.bookings
                             where status = 'menunggu_konfirmasi'),
    'menunggu_bayar', (select count(*) from public.bookings where status = 'menunggu_bayar'),
    'hampir_hangus', (select count(*) from public.bookings
                       where status in ('menunggu_konfirmasi', 'menunggu_bayar')
                         and ditahan_sampai < now() + interval '10 minutes'),
    'pengajuan_menunggu', (select count(*) from public.venue_applications
                            where status = 'menunggu'),
    'refund_menunggu', (select count(*) from public.refunds
                         where status in ('menunggu', 'diproses')),
    'antrian', coalesce((
      select jsonb_agg(jsonb_build_object(
               'kode', b.kode, 'status', b.status, 'venue', v.nama,
               'tanggal', b.tanggal, 'jam_mulai', b.jam_mulai,
               'ditahan_sampai', b.ditahan_sampai, 'wa_dibuka', b.wa_dibuka_pada is not null
             ) order by b.ditahan_sampai)
        from (select * from public.bookings
               where status in ('menunggu_konfirmasi', 'menunggu_bayar')
               order by ditahan_sampai limit 8) b
        join public.venues v on v.id = b.venue_id
    ), '[]'::jsonb),
    'pengajuan', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'nama_venue', a.nama_venue, 'kecamatan', a.kecamatan,
               'dibuat_pada', a.dibuat_pada
             ) order by a.dibuat_pada)
        from (select * from public.venue_applications where status = 'menunggu'
               order by dibuat_pada limit 5) a
    ), '[]'::jsonb),
    'refund', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.id, 'kode', b.kode, 'jumlah', r.jumlah, 'status', r.status,
               'dibuat_pada', r.dibuat_pada
             ) order by r.dibuat_pada)
        from (select * from public.refunds where status in ('menunggu', 'diproses')
               order by dibuat_pada limit 5) r
        join public.bookings b on b.id = r.booking_id
    ), '[]'::jsonb),
    'venue_tanpa_foto', coalesce((
      select jsonb_agg(jsonb_build_object('id', v.id, 'nama', v.nama, 'slug', v.slug)
               order by v.nama)
        from public.venues v
       where v.status <> 'draf'
         and not exists (select 1 from public.venue_photos f where f.venue_id = v.id)
    ), '[]'::jsonb),
    'terbaru', coalesce((
      select jsonb_agg(t.isi order by t.waktu desc)
        from (
          (select b.dibuat_pada as waktu,
                  jsonb_build_object('jenis', 'booking', 'kode', b.kode, 'status', b.status,
                                     'venue', v.nama, 'sumber', b.sumber,
                                     'waktu', b.dibuat_pada) as isi
             from public.bookings b
             join public.venues v on v.id = b.venue_id
            order by b.dibuat_pada desc limit 10)
          union all
          (select a.dibuat_pada,
                  jsonb_build_object('jenis', 'pengajuan', 'id', a.id, 'status', a.status,
                                     'venue', a.nama_venue, 'waktu', a.dibuat_pada)
             from public.venue_applications a
            order by a.dibuat_pada desc limit 10)
          order by 1 desc
          limit 10
        ) t
    ), '[]'::jsonb)
  )
    into v_hasil;
  return v_hasil;
end;
$$;

-- Booking (AD-33) ----------------------------------------------------------------------------
create function public.admin_bookings(
  p_cari text default null,
  p_status text[] default null,
  p_venue uuid default null,
  p_dari date default null,
  p_sampai date default null,
  p_tanggal_dibuat boolean default false,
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
  v_cari text := upper(nullif(trim(coalesce(p_cari, '')), ''));
  v_digit text := nullif(regexp_replace(coalesce(p_cari, ''), '[^0-9]', '', 'g'), '');
  v_batas integer := least(greatest(coalesce(p_batas, 25), 1), 200);
  v_total integer;
  v_baris jsonb;
begin
  perform private.wajib_staf_admin();
  if v_digit is not null and left(v_digit, 1) = '0' then
    v_digit := '62' || substr(v_digit, 2);
  end if;

  with dasar as (
    select b.*, v.nama as venue_nama, c.nama as court_nama, cu.nama as pemesan_nama,
           cu.no_wa as pemesan_wa
      from public.bookings b
      join public.venues v on v.id = b.venue_id
      join public.courts c on c.id = b.court_id
      left join public.customers cu on cu.id = b.customer_id
     where (p_status is null or cardinality(p_status) = 0 or b.status = any(p_status))
       and (p_venue is null or b.venue_id = p_venue)
       and (p_dari is null or (case when p_tanggal_dibuat
              then (b.dibuat_pada at time zone 'Asia/Jakarta')::date else b.tanggal end) >= p_dari)
       and (p_sampai is null or (case when p_tanggal_dibuat
              then (b.dibuat_pada at time zone 'Asia/Jakarta')::date else b.tanggal end) <= p_sampai)
       and (v_cari is null
            or b.kode like '%' || v_cari || '%'
            or upper(coalesce(cu.nama, '')) like '%' || v_cari || '%'
            or (v_digit is not null and length(v_digit) >= 4
                and cu.no_wa like '%' || v_digit || '%'))
  )
  select (select count(*) from dasar),
         coalesce(jsonb_agg(jsonb_build_object(
           'kode', d.kode, 'status', d.status, 'sumber', d.sumber, 'venue', d.venue_nama,
           'venue_id', d.venue_id, 'lapangan', d.court_nama, 'tanggal', d.tanggal,
           'jam_mulai', d.jam_mulai, 'durasi_jam', d.durasi_jam, 'total', d.total,
           'pemesan', coalesce(d.pemesan_nama, case when d.sumber = 'walk_in' then 'Walk-in' end),
           'wa_samaran', private.samarkan_wa(d.pemesan_wa),
           'customer_id', d.customer_id,
           'dibuat_pada', d.dibuat_pada, 'check_in_pada', d.check_in_pada
         ) order by d.urutan), '[]'::jsonb)
    into v_total, v_baris
    from (
      select dasar.*, row_number() over (order by dasar.dibuat_pada desc, dasar.kode) as urutan
        from dasar
       order by urutan
       limit v_batas offset greatest(coalesce(p_offset, 0), 0)
    ) d;

  return jsonb_build_object('total', v_total, 'baris', v_baris);
end;
$$;

create function public.admin_booking_detail(p_kode text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  v_hasil jsonb;
begin
  perform private.wajib_staf_admin();
  select * into b from public.bookings where kode = upper(trim(p_kode));
  if not found then
    raise exception 'BOOKING_TIDAK_DITEMUKAN' using detail = 'Kode booking tidak ditemukan.';
  end if;

  select jsonb_build_object(
    'kode', b.kode,
    'status', b.status,
    'sumber', b.sumber,
    'tanggal', b.tanggal,
    'jam_mulai', b.jam_mulai,
    'durasi_jam', b.durasi_jam,
    'total', b.total,
    'ditahan_sampai', b.ditahan_sampai,
    'bayar_di_tempat', b.bayar_di_tempat,
    'dibuat_pada', b.dibuat_pada,
    'wa_dibuka_pada', b.wa_dibuka_pada,
    'dikonfirmasi_pada', b.dikonfirmasi_pada,
    'dilunasi_pada', b.dilunasi_pada,
    'check_in_pada', b.check_in_pada,
    'alasan_batal', b.alasan_batal,
    'catatan_admin', b.catatan_admin,
    'venue', (select jsonb_build_object('id', v.id, 'nama', v.nama, 'slug', v.slug)
                from public.venues v where v.id = b.venue_id),
    'lapangan', (select c.nama from public.courts c where c.id = b.court_id),
    'pemesan', (select jsonb_build_object(
                  'id', cu.id, 'nama', coalesce(cu.nama, '(data dihapus)'),
                  'wa_samaran', private.samarkan_wa(cu.no_wa))
                  from public.customers cu where cu.id = b.customer_id),
    'tambahan', coalesce((select jsonb_agg(jsonb_build_object(
                  'nama', a.nama, 'qty', ba.qty, 'harga_satuan', ba.harga_satuan))
                  from public.booking_addons ba join public.addons a on a.id = ba.addon_id
                 where ba.booking_id = b.id), '[]'::jsonb),
    'pembayaran', coalesce((select jsonb_agg(jsonb_build_object(
                  'id', pa.id, 'metode', pa.metode, 'jumlah', pa.jumlah,
                  'referensi', pa.referensi, 'dibayar_pada', pa.dibayar_pada,
                  'dicatat_oleh', pr.nama) order by pa.dibayar_pada)
                  from public.payments pa
                  left join public.profiles pr on pr.id = pa.dicatat_oleh
                 where pa.booking_id = b.id), '[]'::jsonb),
    'refund', coalesce((select jsonb_agg(jsonb_build_object(
                  'id', r.id, 'jumlah', r.jumlah, 'alasan', r.alasan, 'status', r.status,
                  'dibuat_pada', r.dibuat_pada, 'selesai_pada', r.selesai_pada)
                  order by r.dibuat_pada)
                  from public.refunds r where r.booking_id = b.id), '[]'::jsonb),
    'riwayat', coalesce((select jsonb_agg(jsonb_build_object(
                  'waktu', e.terjadi_pada, 'event', e.nama_event, 'properti', e.properti)
                  order by e.terjadi_pada)
                  from public.analytics_events e
                 where e.properti ->> 'kode' = b.kode
                   and e.nama_event in ('booking_submit', 'wa_click', 'booking_confirmed',
                                        'booking_paid', 'booking_cancel')), '[]'::jsonb)
  )
    into v_hasil;
  return v_hasil;
end;
$$;

-- Batalkan booking oleh admin (AD-33). Booking lunas yang dibatalkan bisa direfund terpisah.
create function public.admin_cancel_booking(p_kode text, p_alasan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
begin
  perform private.wajib_admin();
  if coalesce(length(trim(p_alasan)), 0) < 3 then
    raise exception 'ALASAN_WAJIB' using detail = 'Isi alasan pembatalan.';
  end if;
  b := private.ambil_booking_kelola(p_kode);
  if b.status not in ('menunggu_konfirmasi', 'menunggu_bayar', 'lunas') then
    raise exception 'STATUS_TIDAK_SESUAI'
      using detail = 'Hanya booking yang menunggu atau lunas (belum check-in) yang bisa dibatalkan.';
  end if;
  perform private.lepas_booking(b.id, 'batal', left(trim(p_alasan), 300));
end;
$$;

-- Pembayaran & refund (AD-34) ----------------------------------------------------------------
create function public.admin_payments(
  p_dari date,
  p_sampai date,
  p_venue uuid default null,
  p_batas integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_awal timestamptz := p_dari::timestamp at time zone 'Asia/Jakarta';
  v_akhir timestamptz := (p_sampai + 1)::timestamp at time zone 'Asia/Jakarta';
  v_batas integer := least(greatest(coalesce(p_batas, 50), 1), 500);
  v_hasil jsonb;
begin
  perform private.wajib_staf_admin();
  perform private.cek_rentang(p_dari, p_sampai);

  with dasar as (
    select pa.*, b.kode, b.sumber, v.nama as venue_nama, pr.nama as pencatat
      from public.payments pa
      join public.bookings b on b.id = pa.booking_id
      join public.venues v on v.id = b.venue_id
      left join public.profiles pr on pr.id = pa.dicatat_oleh
     where pa.dibayar_pada >= v_awal and pa.dibayar_pada < v_akhir
       and (p_venue is null or b.venue_id = p_venue)
  )
  select jsonb_build_object(
    'total', (select count(*) from dasar),
    'jumlah_total', (select coalesce(sum(jumlah), 0) from dasar),
    'per_metode', coalesce((select jsonb_object_agg(m.metode, m.jumlah)
                              from (select metode, sum(jumlah) as jumlah from dasar
                                     group by metode) m), '{}'::jsonb),
    'baris', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', d.id, 'kode', d.kode, 'sumber', d.sumber, 'venue', d.venue_nama,
               'metode', d.metode, 'jumlah', d.jumlah, 'referensi', d.referensi,
               'dibayar_pada', d.dibayar_pada, 'dicatat_oleh', d.pencatat
             ) order by d.urutan)
        from (select dasar.*, row_number() over (order by dasar.dibayar_pada desc, dasar.id) as urutan
                from dasar order by urutan
               limit v_batas offset greatest(coalesce(p_offset, 0), 0)) d
    ), '[]'::jsonb)
  )
    into v_hasil;
  return v_hasil;
end;
$$;

create function public.admin_refunds(p_status text[] default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.wajib_staf_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', r.id, 'kode', b.kode, 'venue', v.nama, 'jumlah', r.jumlah, 'alasan', r.alasan,
             'status', r.status, 'dibuat_pada', r.dibuat_pada, 'selesai_pada', r.selesai_pada,
             'diproses_oleh', pr.nama
           ) order by r.dibuat_pada desc)
      from public.refunds r
      join public.bookings b on b.id = r.booking_id
      join public.venues v on v.id = b.venue_id
      left join public.profiles pr on pr.id = r.diproses_oleh
     where p_status is null or cardinality(p_status) = 0 or r.status = any(p_status)
  ), '[]'::jsonb);
end;
$$;

create function public.admin_buat_refund(p_kode text, p_jumlah integer, p_alasan text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  v_dibayar bigint;
  v_direfund bigint;
  v_id uuid;
begin
  perform private.wajib_admin();
  if coalesce(length(trim(p_alasan)), 0) < 3 then
    raise exception 'ALASAN_WAJIB' using detail = 'Isi alasan refund.';
  end if;
  b := private.ambil_booking_kelola(p_kode);
  select coalesce(sum(jumlah), 0) into v_dibayar from public.payments where booking_id = b.id;
  select coalesce(sum(jumlah), 0) into v_direfund from public.refunds
   where booking_id = b.id and status <> 'ditolak';
  if p_jumlah is null or p_jumlah <= 0 or p_jumlah > v_dibayar - v_direfund then
    raise exception 'JUMLAH_TIDAK_VALID'
      using detail = format('Jumlah refund 1 sampai %s (sisa pembayaran yang belum direfund).',
                            greatest(v_dibayar - v_direfund, 0));
  end if;
  insert into public.refunds (booking_id, jumlah, alasan, status, diproses_oleh)
  values (b.id, p_jumlah, left(trim(p_alasan), 300), 'menunggu', auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create function public.admin_ubah_refund(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lama text;
begin
  perform private.wajib_admin();
  if p_status not in ('diproses', 'selesai', 'ditolak') then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Status refund tidak dikenal.';
  end if;
  select status into v_lama from public.refunds where id = p_id for update;
  if not found then
    raise exception 'REFUND_TIDAK_DITEMUKAN' using detail = 'Refund tidak ditemukan.';
  end if;
  if v_lama in ('selesai', 'ditolak') then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Refund ini sudah selesai atau ditolak.';
  end if;
  update public.refunds
     set status = p_status,
         diproses_oleh = auth.uid(),
         selesai_pada = case when p_status in ('selesai', 'ditolak') then now() else null end
   where id = p_id;
end;
$$;

-- Venue (AD-30, AD-31) -----------------------------------------------------------------------
create function public.admin_venues()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.wajib_staf_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', v.id, 'slug', v.slug, 'nama', v.nama, 'kecamatan', v.kecamatan,
             'status', v.status, 'terverifikasi', v.terverifikasi, 'bisa_booking', v.bisa_booking,
             'unggulan', v.unggulan, 'urutan_unggulan', v.urutan_unggulan,
             'data_contoh', v.data_contoh,
             'jumlah_lapangan', (select count(*) from public.courts c
                                  where c.venue_id = v.id and c.aktif),
             'jumlah_foto', (select count(*) from public.venue_photos f where f.venue_id = v.id),
             'foto_utama', (select f.storage_path from public.venue_photos f
                             where f.venue_id = v.id order by f.urutan limit 1),
             'kontak_terverifikasi', coalesce((select vc.kontak_terverifikasi
                                                from public.venue_contacts vc
                                               where vc.venue_id = v.id), false),
             'mitra', coalesce((select jsonb_agg(pr.nama order by pr.nama)
                                  from public.venue_members vm
                                  join public.profiles pr on pr.id = vm.user_id
                                 where vm.venue_id = v.id), '[]'::jsonb)
           ) order by v.nama)
      from public.venues v
  ), '[]'::jsonb);
end;
$$;

create function public.admin_set_unggulan(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jumlah integer := coalesce(cardinality(p_ids), 0);
  v_tidak_layak text;
begin
  perform private.wajib_admin();
  if v_jumlah < 4 or v_jumlah > 6 then
    raise exception 'JUMLAH_UNGGULAN' using detail = 'Pilih 4 sampai 6 venue unggulan.';
  end if;
  if (select count(distinct x) from unnest(p_ids) x) <> v_jumlah then
    raise exception 'JUMLAH_UNGGULAN' using detail = 'Ada venue yang dipilih dua kali.';
  end if;
  select string_agg(coalesce(v.nama, x::text), ', ')
    into v_tidak_layak
    from unnest(p_ids) x
    left join public.venues v on v.id = x
   where v.id is null
      or not v.terverifikasi
      or v.status = 'draf'
      or not exists (select 1 from public.venue_photos f where f.venue_id = v.id);
  if v_tidak_layak is not null then
    raise exception 'VENUE_TIDAK_LAYAK'
      using detail = 'Hanya venue terverifikasi yang punya foto: ' || v_tidak_layak;
  end if;

  update public.venues
     set unggulan = false, urutan_unggulan = null
   where unggulan and not (id = any(p_ids));
  update public.venues v
     set unggulan = true, urutan_unggulan = u.urutan
    from unnest(p_ids) with ordinality as u(id, urutan)
   where v.id = u.id
     and (not v.unggulan or v.urutan_unggulan is distinct from u.urutan);
end;
$$;

-- Pengajuan venue (AD-32) ---------------------------------------------------------------------
create function public.admin_pengajuan(p_status text default 'menunggu')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.wajib_staf_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', a.id, 'nama_pemilik', a.nama_pemilik,
             'no_wa', case when private.is_admin() then a.no_wa
                           else private.samarkan_wa(a.no_wa) end,
             'email', case when private.is_admin() then a.email
                           else private.samarkan_email(a.email) end,
             'nama_venue', a.nama_venue, 'kecamatan', a.kecamatan, 'alamat', a.alamat,
             'jumlah_lapangan', a.jumlah_lapangan, 'status', a.status, 'catatan', a.catatan,
             'venue_id', a.venue_id, 'venue_slug', v.slug, 'ditinjau_pada', a.ditinjau_pada,
             'ditinjau_oleh', pr.nama, 'dibuat_pada', a.dibuat_pada
           ) order by a.dibuat_pada desc)
      from public.venue_applications a
      left join public.venues v on v.id = a.venue_id
      left join public.profiles pr on pr.id = a.ditinjau_oleh
     where p_status is null or a.status = p_status
  ), '[]'::jsonb);
end;
$$;

-- Setujui: venue draf + lapangan dibuat di sini; akun mitra diundang dari server.
create function public.admin_setujui_pengajuan(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.venue_applications;
  v_dasar text;
  v_slug text;
  v_n integer := 1;
  v_venue uuid;
begin
  perform private.wajib_admin();
  select * into a from public.venue_applications where id = p_id for update;
  if not found then
    raise exception 'PENGAJUAN_TIDAK_DITEMUKAN' using detail = 'Pengajuan tidak ditemukan.';
  end if;
  if a.status <> 'menunggu' then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Pengajuan ini sudah ditinjau.';
  end if;

  v_dasar := trim(both '-' from regexp_replace(lower(a.nama_venue), '[^a-z0-9]+', '-', 'g'));
  v_dasar := coalesce(nullif(left(v_dasar, 60), ''), 'venue');
  v_dasar := trim(both '-' from v_dasar);
  v_slug := v_dasar;
  while exists (select 1 from public.venues where slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_dasar || '-' || v_n;
  end loop;

  -- Koordinat awal: pusat Kota Semarang, dilengkapi mitra/admin di Dashboard Mitra.
  insert into public.venues (slug, nama, kecamatan, alamat, lat, lng, status, jam_buka, jam_tutup)
  values (v_slug, a.nama_venue, a.kecamatan, a.alamat, -6.9932, 110.4203, 'draf', 6, 22)
  returning id into v_venue;

  insert into public.courts (venue_id, urutan, nama)
  select v_venue, n, 'Lapangan ' || n
    from generate_series(1, greatest(coalesce(a.jumlah_lapangan, 1), 1)) n;

  update public.venue_applications
     set status = 'disetujui', venue_id = v_venue, ditinjau_oleh = auth.uid(), ditinjau_pada = now()
   where id = a.id;

  return jsonb_build_object('venue_id', v_venue, 'slug', v_slug, 'email', a.email,
                            'nama_pemilik', a.nama_pemilik);
end;
$$;

create function public.admin_tolak_pengajuan(p_id uuid, p_alasan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.wajib_admin();
  if coalesce(length(trim(p_alasan)), 0) < 3 then
    raise exception 'ALASAN_WAJIB' using detail = 'Isi alasan penolakan.';
  end if;
  update public.venue_applications
     set status = 'ditolak', catatan = left(trim(p_alasan), 500),
         ditinjau_oleh = auth.uid(), ditinjau_pada = now()
   where id = p_id and status = 'menunggu';
  if not found then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Pengajuan tidak ditemukan atau sudah ditinjau.';
  end if;
end;
$$;

-- Akun & mitra (AD-35) ------------------------------------------------------------------------
create function public.admin_akun()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.wajib_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', p.id, 'nama', p.nama, 'email', u.email, 'peran', p.peran, 'aktif', p.aktif,
             'dibuat_pada', p.dibuat_pada, 'terakhir_masuk', u.last_sign_in_at,
             'diundang', u.invited_at is not null and u.last_sign_in_at is null,
             'venue', coalesce((select jsonb_agg(jsonb_build_object(
                                  'id', v.id, 'nama', v.nama, 'peran', vm.peran) order by v.nama)
                                  from public.venue_members vm
                                  join public.venues v on v.id = vm.venue_id
                                 where vm.user_id = p.id), '[]'::jsonb)
           ) order by case p.peran when 'admin' then 0 when 'pemantau' then 1 when 'mitra' then 2
                      else 3 end, p.nama)
      from public.profiles p
      join auth.users u on u.id = p.id
     where p.peran <> 'pemain'
        or exists (select 1 from public.venue_members vm where vm.user_id = p.id)
  ), '[]'::jsonb);
end;
$$;

create function public.admin_ubah_akun(p_id uuid, p_peran text, p_aktif boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.wajib_admin();
  if p_peran not in ('pemain', 'mitra', 'admin', 'pemantau') then
    raise exception 'PERAN_TIDAK_VALID' using detail = 'Peran tidak dikenal.';
  end if;
  if p_id = auth.uid() and (p_peran <> 'admin' or not p_aktif) then
    raise exception 'AKUN_SENDIRI'
      using detail = 'Tidak bisa menurunkan peran atau menonaktifkan akun sendiri.';
  end if;
  update public.profiles set peran = p_peran, aktif = p_aktif where id = p_id;
  if not found then
    raise exception 'AKUN_TIDAK_DITEMUKAN' using detail = 'Akun tidak ditemukan.';
  end if;
end;
$$;

create function public.admin_atur_venue_akun(p_user uuid, p_venue uuid, p_tambah boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.wajib_admin();
  if p_tambah then
    insert into public.venue_members (venue_id, user_id, peran)
    values (p_venue, p_user, 'pemilik')
    on conflict (venue_id, user_id) do nothing;
    update public.profiles set peran = 'mitra' where id = p_user and peran = 'pemain';
  else
    delete from public.venue_members where venue_id = p_venue and user_id = p_user;
  end if;
end;
$$;

-- Log aktivitas (AD-37) -----------------------------------------------------------------------
create function public.admin_log(
  p_objek text default null,
  p_aksi text default null,
  p_dari date default null,
  p_sampai date default null,
  p_batas integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_batas integer := least(greatest(coalesce(p_batas, 50), 1), 500);
begin
  perform private.wajib_admin();
  return (
    with dasar as (
      select l.*, pr.nama as pengguna
        from public.admin_audit_log l
        left join public.profiles pr on pr.id = l.user_id
       where (p_objek is null or l.objek = p_objek)
         and (p_aksi is null or l.aksi = p_aksi)
         and (p_dari is null or l.terjadi_pada >= p_dari::timestamp at time zone 'Asia/Jakarta')
         and (p_sampai is null
              or l.terjadi_pada < (p_sampai + 1)::timestamp at time zone 'Asia/Jakarta')
    )
    select jsonb_build_object(
      'total', (select count(*) from dasar),
      'baris', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', d.id, 'waktu', d.terjadi_pada, 'pengguna', coalesce(d.pengguna, 'Sistem'),
                 'aksi', d.aksi, 'objek', d.objek, 'objek_id', d.objek_id,
                 'sebelum', d.data_sebelum, 'sesudah', d.data_sesudah
               ) order by d.terjadi_pada desc, d.id desc)
          from (select * from dasar order by terjadi_pada desc, id desc
                 limit v_batas offset greatest(coalesce(p_offset, 0), 0)) d
      ), '[]'::jsonb)
    )
  );
end;
$$;

-- Izin --------------------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.admin_antrian(uuid)',
    'public.admin_perhatian()',
    'public.admin_bookings(text, text[], uuid, date, date, boolean, integer, integer)',
    'public.admin_booking_detail(text)',
    'public.admin_cancel_booking(text, text)',
    'public.admin_payments(date, date, uuid, integer, integer)',
    'public.admin_refunds(text[])',
    'public.admin_buat_refund(text, integer, text)',
    'public.admin_ubah_refund(uuid, text)',
    'public.admin_venues()',
    'public.admin_set_unggulan(uuid[])',
    'public.admin_pengajuan(text)',
    'public.admin_setujui_pengajuan(uuid)',
    'public.admin_tolak_pengajuan(uuid, text)',
    'public.admin_akun()',
    'public.admin_ubah_akun(uuid, text, boolean)',
    'public.admin_atur_venue_akun(uuid, uuid, boolean)',
    'public.admin_log(text, text, date, date, integer, integer)'
  ]
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end;
$$;
