-- =============================================================================
-- Dashboard Mitra (PROMPT-SUPABASE Tahap 4, PRD 4.2 M-01/M-03/M-05/M-08/M-11).
-- Data pemesan hanya bisa dibaca admin, jadi mitra mendapatkannya lewat RPC
-- security definer yang memeriksa keanggotaan venue (private.boleh_kelola_venue).
-- =============================================================================

-- Venue dari slug (dipakai kebijakan Storage; folder unggahan = slug venue).
create or replace function private.venue_dari_slug(p_slug text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select v.id from public.venues v where v.slug = p_slug
$$;

-- Papan jadwal: satu baris per lapangan x jam untuk tanggal tertentu ---------------------------
create function public.mitra_jadwal(p_venue uuid, p_tanggal date)
returns table (
  court_id uuid,
  court_nama text,
  urutan smallint,
  jam smallint,
  status text,
  booking_kode text,
  pemesan_nama text,
  blok_id uuid,
  blok_alasan text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.venues;
begin
  if not private.boleh_kelola_venue(p_venue) then
    raise exception 'TIDAK_BERHAK' using detail = 'Akun ini bukan pengelola venue tersebut.';
  end if;
  select * into v from public.venues where id = p_venue;
  if not found then
    raise exception 'VENUE_TIDAK_DITEMUKAN' using detail = 'Venue tidak ditemukan.';
  end if;

  -- Penahanan yang sudah lewat batas dilepas dulu supaya jam tampil kosong.
  perform private.lepas_yang_kedaluwarsa(null, p_tanggal);

  return query
  select
    c.id,
    c.nama,
    c.urutan,
    h.jam::smallint,
    case
      when b.id is not null then
        case b.status
          when 'menunggu_konfirmasi' then 'konfirmasi'
          when 'menunggu_bayar' then 'bayar'
          when 'lunas' then 'lunas'
          when 'selesai' then 'selesai'
          else 'kosong'
        end
      when blk.id is not null then 'diblokir'
      when private.waktu_main(p_tanggal, h.jam) < now() then 'lewat'
      else 'kosong'
    end,
    b.kode,
    cu.nama,
    blk.id,
    blk.alasan
  from public.courts c
  cross join lateral generate_series(
    coalesce(v.jam_buka, 6),
    greatest(coalesce(v.jam_tutup, 22) - 1, coalesce(v.jam_buka, 6))
  ) as h(jam)
  left join public.booking_slots s
    on s.court_id = c.id and s.tanggal = p_tanggal and s.jam = h.jam
  left join public.bookings b
    on b.id = s.booking_id
   and b.status in ('menunggu_konfirmasi', 'menunggu_bayar', 'lunas', 'selesai')
  left join public.customers cu on cu.id = b.customer_id
  left join lateral (
    select sb.id, sb.alasan
      from public.slot_blocks sb
     where sb.court_id = c.id
       and sb.tanggal = p_tanggal
       and h.jam >= sb.jam_mulai
       and h.jam < sb.jam_selesai
     limit 1
  ) blk on true
  where c.venue_id = p_venue and c.aktif
  order by c.urutan, h.jam;
end;
$$;

-- Antrian konfirmasi (M-11): booking yang menunggu konfirmasi / pembayaran ---------------------
create function public.mitra_antrian(p_venue uuid)
returns table (
  kode text,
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
  dibuat_pada timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.boleh_kelola_venue(p_venue) then
    raise exception 'TIDAK_BERHAK' using detail = 'Akun ini bukan pengelola venue tersebut.';
  end if;
  perform private.lepas_yang_kedaluwarsa(null, null);

  return query
  select b.kode, cu.nama, cu.no_wa, c.nama, b.tanggal, b.jam_mulai, b.durasi_jam, b.total,
         b.status, b.ditahan_sampai, b.wa_dibuka_pada, b.dibuat_pada
    from public.bookings b
    join public.customers cu on cu.id = b.customer_id
    join public.courts c on c.id = b.court_id
   where b.venue_id = p_venue
     and b.status in ('menunggu_konfirmasi', 'menunggu_bayar')
   order by b.ditahan_sampai nulls last, b.dibuat_pada;
end;
$$;

-- Daftar semua booking (tab "Semua booking") ---------------------------------------------------
create function public.mitra_booking_list(p_venue uuid, p_dari date, p_sampai date)
returns table (
  kode text,
  pemesan_nama text,
  no_wa_samaran text,
  court_nama text,
  tanggal date,
  jam_mulai smallint,
  durasi_jam smallint,
  total integer,
  status text,
  sumber text,
  check_in_pada timestamptz,
  dibuat_pada timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.boleh_kelola_venue(p_venue) then
    raise exception 'TIDAK_BERHAK' using detail = 'Akun ini bukan pengelola venue tersebut.';
  end if;

  return query
  select b.kode, cu.nama, private.samarkan_wa(cu.no_wa), c.nama, b.tanggal, b.jam_mulai,
         b.durasi_jam, b.total, b.status, b.sumber, b.check_in_pada, b.dibuat_pada
    from public.bookings b
    left join public.customers cu on cu.id = b.customer_id
    join public.courts c on c.id = b.court_id
   where b.venue_id = p_venue
     and b.tanggal between p_dari and p_sampai
   order by b.tanggal desc, b.jam_mulai desc;
end;
$$;

-- Riwayat pembayaran (M-08) --------------------------------------------------------------------
create function public.mitra_pembayaran(p_venue uuid, p_dari date, p_sampai date)
returns table (
  kode text,
  pemesan_nama text,
  court_nama text,
  tanggal date,
  jam_mulai smallint,
  metode text,
  jumlah integer,
  referensi text,
  dibayar_pada timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.boleh_kelola_venue(p_venue) then
    raise exception 'TIDAK_BERHAK' using detail = 'Akun ini bukan pengelola venue tersebut.';
  end if;

  return query
  select b.kode, cu.nama, c.nama, b.tanggal, b.jam_mulai, p.metode, p.jumlah, p.referensi,
         p.dibayar_pada
    from public.payments p
    join public.bookings b on b.id = p.booking_id
    left join public.customers cu on cu.id = b.customer_id
    join public.courts c on c.id = b.court_id
   where b.venue_id = p_venue
     and b.tanggal between p_dari and p_sampai
   order by p.dibayar_pada desc;
end;
$$;

-- Teks pengaturan yang dipakai dashboard mitra (template WA & instruksi bayar) -----------------
create function public.mitra_teks_wa()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  hasil jsonb;
begin
  if not (private.is_staf_admin() or exists (
    select 1 from public.venue_members vm where vm.user_id = auth.uid()
  )) then
    raise exception 'TIDAK_BERHAK' using detail = 'Akun ini bukan admin atau mitra.';
  end if;

  select coalesce(jsonb_object_agg(s.kunci, s.nilai), '{}'::jsonb)
    into hasil
    from public.settings s
   where s.kunci in (
     'wa_admin', 'instruksi_bayar', 'template_wa_konfirmasi', 'template_wa_bayar',
     'template_wa_lunas', 'template_wa_tolak', 'template_wa_batal', 'template_wa_pengingat',
     'batas_konfirmasi_menit', 'batas_bayar_menit', 'batas_bayar_sebelum_main_menit'
   );
  return hasil;
end;
$$;

-- Check-in (M-05): booking lunas hari ini menjadi selesai --------------------------------------
create function public.mitra_check_in(p_kode text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  nama text;
  hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  sudah boolean := false;
begin
  select * into b from public.bookings where kode = upper(trim(p_kode)) for update;
  if not found or not private.boleh_kelola_venue(b.venue_id) then
    raise exception 'BOOKING_TIDAK_DITEMUKAN'
      using detail = 'Booking tidak ditemukan atau bukan milik venue Anda.';
  end if;
  if b.tanggal <> hari_ini then
    raise exception 'BUKAN_HARI_INI' using detail = 'Check-in hanya untuk booking hari ini.';
  end if;

  select cu.nama into nama from public.customers cu where cu.id = b.customer_id;

  if b.status = 'selesai' then
    sudah := true;
  elsif b.status <> 'lunas' then
    raise exception 'BELUM_LUNAS'
      using detail = 'Booking belum lunas. Tandai lunas dulu di Antrian konfirmasi.';
  else
    update public.bookings
       set check_in_pada = now(), status = 'selesai'
     where id = b.id
    returning * into b;
  end if;

  return jsonb_build_object(
    'kode', b.kode,
    'pemesan_nama', coalesce(nama, 'Pemesan'),
    'jam_mulai', b.jam_mulai,
    'durasi_jam', b.durasi_jam,
    'sudah_pernah', sudah
  );
end;
$$;

-- Booking walk-in (M-03): langsung lunas bila pengelola mencatat pembayaran ---------------------
create function public.mitra_walk_in(
  p_court uuid,
  p_tanggal date,
  p_jam_mulai integer,
  p_durasi integer,
  p_nama text,
  p_no_wa text,
  p_metode text default 'tunai',
  p_referensi text default null,
  p_catatan text default null
)
returns table (kode text, akses_token text, total integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.courts;
  v public.venues;
  hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  jam_sekarang integer := extract(hour from now() at time zone 'Asia/Jakarta')::integer;
  nama text := trim(coalesce(p_nama, ''));
  wa text := private.normalisasi_wa(p_no_wa);
  pelanggan_id uuid;
  booking public.bookings;
  total_sewa integer := 0;
  jam integer;
  harga integer;
  prime boolean;
  akhir_pekan boolean;
  bentrok text;
begin
  select * into c from public.courts where id = p_court;
  if not found then
    raise exception 'LAPANGAN_TIDAK_VALID' using detail = 'Lapangan tidak ditemukan.';
  end if;
  if not private.boleh_kelola_venue(c.venue_id) then
    raise exception 'TIDAK_BERHAK' using detail = 'Akun ini bukan pengelola venue tersebut.';
  end if;
  select * into v from public.venues where id = c.venue_id;

  if p_tanggal is null or p_tanggal < hari_ini or p_tanggal > hari_ini + 30 then
    raise exception 'TANGGAL_TIDAK_VALID' using detail = 'Pilih tanggal hari ini sampai 30 hari ke depan.';
  end if;
  if p_durasi is null or p_durasi < 1 or p_durasi > 4 then
    raise exception 'DURASI_TIDAK_VALID' using detail = 'Durasi 1 sampai 4 jam.';
  end if;
  if p_jam_mulai is null or p_jam_mulai < coalesce(v.jam_buka, 6)
     or p_jam_mulai + p_durasi > coalesce(v.jam_tutup, 22) then
    raise exception 'JAM_DI_LUAR_JAM_BUKA'
      using detail = format('Jam main harus di antara %s.00 dan %s.00.',
                            coalesce(v.jam_buka, 6), coalesce(v.jam_tutup, 22));
  end if;
  if p_tanggal = hari_ini and p_jam_mulai + p_durasi <= jam_sekarang then
    raise exception 'JAM_SUDAH_LEWAT' using detail = 'Semua jam yang dipilih sudah lewat.';
  end if;
  if length(nama) < 2 or length(nama) > 80 then
    raise exception 'DATA_PEMESAN_TIDAK_VALID' using detail = 'Nama 2 sampai 80 karakter.';
  end if;
  if wa is null then
    raise exception 'DATA_PEMESAN_TIDAK_VALID'
      using detail = 'Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890.';
  end if;
  if p_metode not in ('transfer', 'qris', 'tunai', 'lainnya') then
    raise exception 'PEMBAYARAN_TIDAK_VALID' using detail = 'Metode bayar tidak dikenal.';
  end if;

  perform private.lepas_yang_kedaluwarsa(p_court, p_tanggal);

  insert into public.customers (no_wa, nama, persetujuan_pada)
  values (wa, nama, now())
  on conflict (no_wa) where no_wa is not null
  do update set nama = excluded.nama
  returning id into pelanggan_id;

  akhir_pekan := extract(isodow from p_tanggal) in (6, 7);

  insert into public.bookings (
    kode, customer_id, venue_id, court_id, tanggal, jam_mulai, durasi_jam, status, total,
    ditahan_sampai, sumber, dikonfirmasi_pada, dikonfirmasi_oleh, dilunasi_pada, dilunasi_oleh,
    catatan_admin
  ) values (
    private.buat_kode_booking(), pelanggan_id, c.venue_id, p_court, p_tanggal, p_jam_mulai,
    p_durasi, 'lunas', 0, null, 'walk_in', now(), auth.uid(), now(), auth.uid(),
    nullif(trim(coalesce(p_catatan, '')), '')
  ) returning * into booking;

  begin
    for jam in p_jam_mulai .. p_jam_mulai + p_durasi - 1 loop
      select r.harga_per_jam, r.prime_time into harga, prime
        from public.price_rules r
       where r.court_id = p_court
         and r.hari = case when akhir_pekan then 'weekend' else 'weekday' end
         and r.jam_mulai <= jam and jam < r.jam_selesai
       order by r.jam_mulai desc
       limit 1;
      if harga is null then
        raise exception 'HARGA_TIDAK_ADA' using detail = format('Harga jam %s.00 belum diatur.', jam);
      end if;
      insert into public.booking_slots (booking_id, court_id, tanggal, jam, harga, prime_time)
      values (booking.id, p_court, p_tanggal, jam, harga, prime);
      total_sewa := total_sewa + harga;
      harga := null;
    end loop;
  exception when unique_violation then
    select string_agg(lpad(s.jam::text, 2, '0') || '.00', ', ' order by s.jam) into bentrok
      from public.booking_slots s
     where s.court_id = p_court and s.tanggal = p_tanggal
       and s.jam between p_jam_mulai and p_jam_mulai + p_durasi - 1;
    raise exception 'JAM_SUDAH_DIAMBIL'
      using detail = coalesce('Jam ' || bentrok || ' sudah terisi.', 'Jam ini sudah terisi.'),
            hint = coalesce(bentrok, '');
  end;

  update public.bookings b set total = total_sewa where b.id = booking.id
  returning * into booking;

  insert into public.payments (booking_id, metode, jumlah, referensi, dicatat_oleh)
  values (booking.id, p_metode, total_sewa, nullif(trim(coalesce(p_referensi, '')), ''), auth.uid());

  update public.customers set booking_pertama_pada = coalesce(booking_pertama_pada, now())
   where id = pelanggan_id;

  perform private.catat_event_booking('booking_paid', booking,
    jsonb_build_object('total', total_sewa, 'sumber', 'walk_in'));

  return query select booking.kode, booking.akses_token, booking.total;
end;
$$;

-- Izin ----------------------------------------------------------------------------------------
revoke all on function
  public.mitra_jadwal(uuid, date),
  public.mitra_antrian(uuid),
  public.mitra_booking_list(uuid, date, date),
  public.mitra_pembayaran(uuid, date, date),
  public.mitra_teks_wa(),
  public.mitra_check_in(text),
  public.mitra_walk_in(uuid, date, integer, integer, text, text, text, text, text)
  from public, anon, authenticated;

grant execute on function
  public.mitra_jadwal(uuid, date),
  public.mitra_antrian(uuid),
  public.mitra_booking_list(uuid, date, date),
  public.mitra_pembayaran(uuid, date, date),
  public.mitra_teks_wa(),
  public.mitra_check_in(text),
  public.mitra_walk_in(uuid, date, integer, integer, text, text, text, text, text)
  to authenticated;

grant execute on all functions in schema private to service_role;

-- Unggah/kelola foto venue oleh mitra: folder pertama = slug venue miliknya ---------------------
create policy "mitra mengunggah foto venue mereka" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'venue-photos'
    and private.boleh_kelola_venue(
      private.venue_dari_slug((storage.foldername(name))[1])
    )
  );

create policy "mitra mengubah foto venue mereka" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'venue-photos'
    and private.boleh_kelola_venue(
      private.venue_dari_slug((storage.foldername(name))[1])
    )
  );

create policy "mitra menghapus foto venue mereka" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'venue-photos'
    and private.boleh_kelola_venue(
      private.venue_dari_slug((storage.foldername(name))[1])
    )
  );

create policy "mitra membaca foto venue" on storage.objects
  for select to authenticated
  using (bucket_id = 'venue-photos');
