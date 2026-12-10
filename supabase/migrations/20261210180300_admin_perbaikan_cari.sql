-- =============================================================================
-- Perbaikan pencarian panel admin (Tahap 6): pencarian digit berawalan 0 (mis. 4 digit
-- akhir "0002") sebelumnya diubah ke "62002" sehingga tidak ketemu. Kini hanya nomor yang
-- diawali 08 yang dinormalisasi ke 62.
-- =============================================================================

create or replace function public.admin_customers(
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
  -- Hanya nomor lokal lengkap (08…) yang diubah ke 62…; potongan digit (mis. "0002") dicari apa adanya.
  if v_digit is not null and left(v_digit, 2) = '08' then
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

create or replace function public.admin_bookings(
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
  -- Hanya nomor lokal lengkap (08…) yang diubah ke 62…; potongan digit (mis. "0002") dicari apa adanya.
  if v_digit is not null and left(v_digit, 2) = '08' then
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
