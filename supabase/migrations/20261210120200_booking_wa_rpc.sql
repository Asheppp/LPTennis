-- =============================================================================
-- RPC booking lewat WhatsApp (PROMPT-BOOKING-WA bagian 2, PRD v0.5 §1.3).
-- Semua fungsi security definer dengan search_path kosong. Error untuk aplikasi memakai kode
-- huruf besar di MESSAGE (mis. JAM_SUDAH_DIAMBIL) dan penjelasan di DETAIL.
-- =============================================================================

-- Fungsi bantu (skema private, tidak diekspos) ------------------------------------------------

-- 0812-3456-7890 / +62 812 3456 7890 / 62812... / 812... → 62812...; NULL bila tidak valid.
create function private.normalisasi_wa(p_wa text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := regexp_replace(coalesce(p_wa, ''), '[^0-9]', '', 'g');
begin
  if v like '0%' then
    v := '62' || substr(v, 2);
  elsif v like '8%' then
    v := '62' || v;
  end if;
  if v ~ '^62[0-9]{8,13}$' then
    return v;
  end if;
  return null;
end;
$$;

create function private.samarkan_wa(p_wa text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_wa is null then null
    when length(p_wa) < 8 then '••••'
    else '0' || substr(p_wa, 3, 3) || '••••' || right(p_wa, 4)
  end
$$;

create function private.nilai_pengaturan(p_kunci text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select s.nilai from public.settings s where s.kunci = p_kunci
$$;

create function private.menit_pengaturan(p_kunci text, p_bawaan integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select case when jsonb_typeof(s.nilai) = 'number' then (s.nilai #>> '{}')::integer end
       from public.settings s where s.kunci = p_kunci),
    p_bawaan)
$$;

-- Waktu mulai main (WIB) sebagai timestamptz.
create function private.waktu_main(p_tanggal date, p_jam integer)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select (p_tanggal + make_time(p_jam, 0, 0)) at time zone 'Asia/Jakarta'
$$;

create function private.buat_kode_booking()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  -- Tanpa 0/O/1/I supaya mudah dibaca dan diketik.
  huruf constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  kandidat text;
begin
  loop
    kandidat := 'LPT-';
    for i in 1..5 loop
      kandidat := kandidat || substr(huruf, 1 + floor(random() * length(huruf))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.bookings b where b.kode = kandidat);
  end loop;
  return kandidat;
end;
$$;

create function private.catat_event_booking(
  p_nama_event text,
  p_booking public.bookings,
  p_properti jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.analytics_events
    (nama_event, venue_id, visitor_id, session_id, customer_id, properti)
  values (
    p_nama_event, p_booking.venue_id, p_booking.visitor_id, p_booking.session_id,
    p_booking.customer_id, jsonb_build_object('kode', p_booking.kode) || p_properti
  )
$$;

-- Admin, atau mitra anggota venue booking ini.
create function private.boleh_kelola_venue(p_venue_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
     and (private.is_admin() or private.is_anggota_venue(p_venue_id))
$$;

-- Melepas booking (ditolak/batal/hangus): jam kembali kosong, event booking_cancel.
create function private.lepas_booking(p_booking_id uuid, p_status text, p_alasan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
begin
  update public.bookings
     set status = p_status,
         alasan_batal = coalesce(p_alasan, alasan_batal),
         ditahan_sampai = null
   where id = p_booking_id
  returning * into b;
  delete from public.booking_slots where booking_id = p_booking_id;
  perform private.catat_event_booking('booking_cancel', b,
    jsonb_build_object('status', p_status, 'alasan', p_alasan));
end;
$$;

-- Booking yang menunggu (konfirmasi/bayar) dan batas waktunya sudah lewat → hangus.
create function private.lepas_yang_kedaluwarsa(p_court_id uuid default null, p_tanggal date default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  jumlah integer := 0;
begin
  for r in
    select b.id from public.bookings b
     where b.status in ('menunggu_konfirmasi', 'menunggu_bayar')
       and b.ditahan_sampai <= now()
       and (p_court_id is null or b.court_id = p_court_id)
       and (p_tanggal is null or b.tanggal = p_tanggal)
     for update skip locked
  loop
    perform private.lepas_booking(r.id, 'hangus', 'Lewat batas waktu');
    jumlah := jumlah + 1;
  end loop;
  return jumlah;
end;
$$;

-- Booking milik admin/mitra yang memanggil, dikunci untuk diubah.
create function private.ambil_booking_kelola(p_kode text)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
begin
  if auth.uid() is null then
    raise exception 'BUTUH_LOGIN' using detail = 'Masuk sebagai admin atau mitra dulu.';
  end if;
  select * into b from public.bookings
   where kode = upper(trim(p_kode))
   for update;
  if not found or not private.boleh_kelola_venue(b.venue_id) then
    raise exception 'BOOKING_TIDAK_DITEMUKAN'
      using detail = 'Booking tidak ditemukan atau bukan milik venue Anda.';
  end if;
  return b;
end;
$$;

-- create_booking ----------------------------------------------------------------------------

create function public.create_booking(
  p_venue uuid,
  p_court uuid,
  p_tanggal date,
  p_jam_mulai integer,
  p_durasi integer,
  p_nama text,
  p_no_wa text,
  p_email text default null,
  p_addons jsonb default '[]'::jsonb,
  p_visitor_id uuid default null,
  p_session_id uuid default null
)
returns table (kode text, akses_token text, ditahan_sampai timestamptz, total integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.venues;
  hari_ini date := (now() at time zone 'Asia/Jakarta')::date;
  jam_sekarang integer := extract(hour from now() at time zone 'Asia/Jakarta')::integer;
  nama text := trim(coalesce(p_nama, ''));
  wa text := private.normalisasi_wa(p_no_wa);
  email text := nullif(lower(trim(coalesce(p_email, ''))), '');
  akhir_pekan boolean := extract(isodow from p_tanggal) in (6, 7);
  pelanggan_id uuid;
  booking public.bookings;
  total_sewa integer := 0;
  total_tambahan integer := 0;
  jam integer;
  harga integer;
  prime boolean;
  item jsonb;
  addon public.addons;
  qty integer;
  bentrok text;
begin
  -- Venue dan lapangan
  select * into v from public.venues where id = p_venue;
  if not found or v.status <> 'mitra' or not v.terverifikasi or not v.bisa_booking
     or v.jam_buka is null or v.jam_tutup is null then
    raise exception 'VENUE_TIDAK_BISA_BOOKING' using detail = 'Venue ini belum menerima booking online.';
  end if;
  if not exists (select 1 from public.courts c where c.id = p_court and c.venue_id = p_venue and c.aktif) then
    raise exception 'LAPANGAN_TIDAK_VALID' using detail = 'Lapangan tidak ditemukan di venue ini.';
  end if;

  -- Tanggal dan jam (WIB)
  if p_tanggal is null or p_tanggal < hari_ini or p_tanggal > hari_ini + 6 then
    raise exception 'TANGGAL_TIDAK_VALID' using detail = 'Pilih tanggal hari ini sampai 6 hari ke depan.';
  end if;
  if p_durasi is null or p_durasi < 1 or p_durasi > 4 then
    raise exception 'DURASI_TIDAK_VALID' using detail = 'Durasi 1 sampai 4 jam.';
  end if;
  if p_jam_mulai is null or p_jam_mulai < v.jam_buka or p_jam_mulai + p_durasi > v.jam_tutup then
    raise exception 'JAM_DI_LUAR_JAM_BUKA'
      using detail = format('Jam main harus di antara %s.00 dan %s.00.', v.jam_buka, v.jam_tutup);
  end if;
  if p_tanggal = hari_ini and p_jam_mulai <= jam_sekarang then
    raise exception 'JAM_SUDAH_LEWAT' using detail = 'Jam mulai sudah lewat. Pilih jam berikutnya.';
  end if;

  -- Data pemesan
  if length(nama) < 2 or length(nama) > 80 then
    raise exception 'DATA_PEMESAN_TIDAK_VALID' using detail = 'Nama 2 sampai 80 karakter.';
  end if;
  if wa is null then
    raise exception 'DATA_PEMESAN_TIDAK_VALID' using detail = 'Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890.';
  end if;
  if email is not null and email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'DATA_PEMESAN_TIDAK_VALID' using detail = 'Format email tidak valid.';
  end if;

  -- Lepas dulu penahanan yang sudah lewat waktu di lapangan dan tanggal ini.
  perform private.lepas_yang_kedaluwarsa(p_court, p_tanggal);

  -- Maksimal 2 booking belum lunas per nomor WA dan per perangkat (PRD 1.2).
  if (select count(*) from public.bookings b
        left join public.customers c on c.id = b.customer_id
       where b.status in ('menunggu_konfirmasi', 'menunggu_bayar')
         and b.ditahan_sampai > now()
         and (c.no_wa = wa or (p_visitor_id is not null and b.visitor_id = p_visitor_id))) >= 2 then
    raise exception 'BATAS_BOOKING'
      using detail = 'Masih ada 2 booking yang belum lunas. Selesaikan atau batalkan dulu lewat Cek pesanan.';
  end if;

  -- Pemesan dikenali dari nomor WA.
  insert into public.customers (no_wa, nama, email, persetujuan_pada)
  values (wa, nama, email, now())
  on conflict (no_wa) where no_wa is not null
  do update set nama = excluded.nama,
                email = coalesce(excluded.email, public.customers.email),
                persetujuan_pada = now()
  returning id into pelanggan_id;

  -- Booking
  insert into public.bookings (
    kode, customer_id, venue_id, court_id, tanggal, jam_mulai, durasi_jam, status, total,
    ditahan_sampai, sumber, visitor_id, session_id
  ) values (
    private.buat_kode_booking(), pelanggan_id, p_venue, p_court, p_tanggal, p_jam_mulai, p_durasi,
    'menunggu_konfirmasi', 0,
    least(now() + make_interval(mins => private.menit_pengaturan('batas_konfirmasi_menit', 60)),
          private.waktu_main(p_tanggal, p_jam_mulai)),
    'online', p_visitor_id, p_session_id
  ) returning * into booking;

  -- Jam-jamnya (unique court_id+tanggal+jam mencegah booking ganda)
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
      using detail = coalesce('Jam ' || bentrok || ' baru saja diambil orang lain.',
                              'Jam ini baru saja diambil orang lain.'),
            hint = coalesce(bentrok, '');
  end;

  -- Tambahan: [{ "addon_id": uuid, "qty": 1..10 }]
  for item in select * from jsonb_array_elements(coalesce(p_addons, '[]'::jsonb)) loop
    qty := coalesce((item ->> 'qty')::integer, 0);
    continue when qty = 0;
    select * into addon from public.addons a
     where a.id = (item ->> 'addon_id')::uuid and a.venue_id = p_venue and a.aktif;
    if not found or qty < 0 or qty > 10 then
      raise exception 'TAMBAHAN_TIDAK_VALID' using detail = 'Pilihan tambahan tidak valid.';
    end if;
    insert into public.booking_addons (booking_id, addon_id, qty, harga_satuan)
    values (booking.id, addon.id, qty, addon.harga)
    on conflict (booking_id, addon_id) do update set qty = excluded.qty;
    total_tambahan := total_tambahan + addon.harga * qty;
  end loop;

  update public.bookings b set total = total_sewa + total_tambahan
   where b.id = booking.id
  returning * into booking;

  perform private.catat_event_booking('booking_submit', booking,
    jsonb_build_object('total', booking.total));

  return query select booking.kode, booking.akses_token, booking.ditahan_sampai, booking.total;
end;
$$;

-- Pemain membuka WhatsApp dari halaman konfirmasi ---------------------------------------------

create function public.mark_wa_opened(p_kode text, p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
begin
  update public.bookings
     set wa_dibuka_pada = coalesce(wa_dibuka_pada, now())
   where kode = upper(trim(p_kode)) and akses_token = p_token
  returning * into b;
  if not found then
    raise exception 'BOOKING_TIDAK_DITEMUKAN' using detail = 'Kode atau link booking tidak cocok.';
  end if;
  perform private.catat_event_booking('wa_click', b);
end;
$$;

-- Admin/mitra ---------------------------------------------------------------------------------

create function public.confirm_booking(p_kode text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings := private.ambil_booking_kelola(p_kode);
  mulai timestamptz := private.waktu_main(b.tanggal, b.jam_mulai);
  batas timestamptz;
begin
  if b.status <> 'menunggu_konfirmasi' or b.ditahan_sampai <= now() then
    raise exception 'STATUS_TIDAK_SESUAI'
      using detail = 'Hanya booking yang menunggu konfirmasi dan belum lewat batas yang bisa dikonfirmasi.';
  end if;
  -- 3 jam sejak dikonfirmasi, dan paling lambat 2 jam sebelum main (bisa diatur). Bila main
  -- sudah terlalu dekat, batasnya jam mulai main.
  batas := least(
    now() + make_interval(mins => private.menit_pengaturan('batas_bayar_menit', 180)),
    mulai - make_interval(mins => private.menit_pengaturan('batas_bayar_sebelum_main_menit', 120)));
  if batas <= now() then
    batas := least(now() + make_interval(mins => private.menit_pengaturan('batas_bayar_menit', 180)), mulai);
  end if;

  update public.bookings
     set status = 'menunggu_bayar', ditahan_sampai = batas,
         dikonfirmasi_pada = now(), dikonfirmasi_oleh = auth.uid()
   where id = b.id
  returning * into b;
  perform private.catat_event_booking('booking_confirmed', b);
  return b.ditahan_sampai;
end;
$$;

create function public.mark_paid(p_kode text, p_metode text, p_jumlah integer, p_referensi text default null)
returns table (kode text, akses_token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings := private.ambil_booking_kelola(p_kode);
begin
  if b.status not in ('menunggu_konfirmasi', 'menunggu_bayar') then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Booking ini tidak sedang menunggu pembayaran.';
  end if;
  if not exists (select 1 from public.booking_slots s where s.booking_id = b.id) then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Jam booking ini sudah dilepas.';
  end if;
  if p_metode not in ('transfer', 'qris', 'tunai', 'lainnya') then
    raise exception 'PEMBAYARAN_TIDAK_VALID' using detail = 'Metode bayar tidak dikenal.';
  end if;
  if p_jumlah is null or p_jumlah <= 0 then
    raise exception 'PEMBAYARAN_TIDAK_VALID' using detail = 'Jumlah pembayaran harus lebih dari 0.';
  end if;

  insert into public.payments (booking_id, metode, jumlah, referensi, dicatat_oleh)
  values (b.id, p_metode, p_jumlah, nullif(trim(coalesce(p_referensi, '')), ''), auth.uid());

  update public.bookings
     set status = 'lunas', ditahan_sampai = null,
         dilunasi_pada = now(), dilunasi_oleh = auth.uid(),
         dikonfirmasi_pada = coalesce(dikonfirmasi_pada, now()),
         dikonfirmasi_oleh = coalesce(dikonfirmasi_oleh, auth.uid())
   where id = b.id
  returning * into b;

  update public.customers set booking_pertama_pada = coalesce(booking_pertama_pada, now())
   where id = b.customer_id;

  perform private.catat_event_booking('booking_paid', b, jsonb_build_object('total', p_jumlah));
  return query select b.kode, b.akses_token;
end;
$$;

create function public.reject_booking(p_kode text, p_alasan text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings := private.ambil_booking_kelola(p_kode);
begin
  if b.status not in ('menunggu_konfirmasi', 'menunggu_bayar') then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Booking ini tidak bisa ditolak.';
  end if;
  if length(trim(coalesce(p_alasan, ''))) < 3 then
    raise exception 'ALASAN_WAJIB' using detail = 'Tulis alasan penolakan.';
  end if;
  perform private.lepas_booking(b.id, 'ditolak', trim(p_alasan));
end;
$$;

create function public.extend_hold(p_kode text, p_menit integer default 30)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings := private.ambil_booking_kelola(p_kode);
begin
  if b.status not in ('menunggu_konfirmasi', 'menunggu_bayar') then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Hanya booking yang masih menunggu yang bisa diperpanjang.';
  end if;
  if p_menit is null or p_menit < 1 or p_menit > 120 then
    raise exception 'DURASI_TIDAK_VALID' using detail = 'Perpanjangan 1 sampai 120 menit.';
  end if;
  if not exists (select 1 from public.booking_slots s where s.booking_id = b.id) then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Jam booking ini sudah dilepas.';
  end if;
  update public.bookings
     set ditahan_sampai = greatest(ditahan_sampai, now()) + make_interval(mins => p_menit)
   where id = b.id
  returning * into b;
  return b.ditahan_sampai;
end;
$$;

-- Pemain (tanpa login) ------------------------------------------------------------------------

create function public.cancel_booking(p_kode text, p_no_wa text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings;
begin
  select bk.* into b from public.bookings bk
    join public.customers c on c.id = bk.customer_id
   where bk.kode = upper(trim(p_kode)) and c.no_wa = private.normalisasi_wa(p_no_wa)
   for update of bk;
  if not found then
    raise exception 'BOOKING_TIDAK_DITEMUKAN' using detail = 'Kode booking dan nomor WhatsApp tidak cocok.';
  end if;
  if b.status in ('lunas', 'selesai') then
    raise exception 'BATAL_LEWAT_ADMIN'
      using detail = 'Booking yang sudah lunas dibatalkan lewat WhatsApp ke admin.';
  end if;
  if b.status not in ('menunggu_konfirmasi', 'menunggu_bayar') then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Booking ini sudah tidak aktif.';
  end if;
  perform private.lepas_booking(b.id, 'batal', 'Dibatalkan pemesan');
end;
$$;

-- Data booking untuk halaman konfirmasi, cek pesanan, dan e-tiket. Cocok bila kode +
-- (token atau nomor WA). Nomor WA pemesan tidak dikembalikan utuh.
create function public.get_booking_public(p_kode text, p_token_or_wa text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  b public.bookings;
  pemesan public.customers;
  v public.venues;
  lapangan public.courts;
  kontak public.venue_contacts;
  wa_tujuan text;
  status_efektif text;
begin
  select bk.* into b from public.bookings bk
    left join public.customers c on c.id = bk.customer_id
   where bk.kode = upper(trim(p_kode))
     and (bk.akses_token = p_token_or_wa
          or (c.no_wa is not null and c.no_wa = private.normalisasi_wa(p_token_or_wa)));
  if not found then
    return null;
  end if;

  select * into pemesan from public.customers where id = b.customer_id;
  select * into v from public.venues where id = b.venue_id;
  select * into lapangan from public.courts where id = b.court_id;
  select * into kontak from public.venue_contacts where venue_id = b.venue_id;

  wa_tujuan := case when kontak.kontak_terverifikasi and kontak.wa_booking is not null
                    then kontak.wa_booking
                    else nullif(private.nilai_pengaturan('wa_admin') #>> '{}', '') end;
  status_efektif := case when b.status in ('menunggu_konfirmasi', 'menunggu_bayar')
                          and b.ditahan_sampai <= now() then 'hangus' else b.status end;

  return jsonb_build_object(
    'kode', b.kode,
    'akses_token', b.akses_token,
    'status', status_efektif,
    'tanggal', b.tanggal,
    'jam_mulai', b.jam_mulai,
    'durasi_jam', b.durasi_jam,
    'total', b.total,
    'ditahan_sampai', b.ditahan_sampai,
    'wa_dibuka_pada', b.wa_dibuka_pada,
    'dibuat_pada', b.dibuat_pada,
    'check_in_pada', b.check_in_pada,
    'alasan_batal', b.alasan_batal,
    'venue', jsonb_build_object('nama', v.nama, 'slug', v.slug, 'alamat', v.alamat,
                                'kecamatan', v.kecamatan, 'aturan', to_jsonb(v.aturan)),
    'lapangan', jsonb_build_object('nama', lapangan.nama, 'permukaan', lapangan.permukaan,
                                   'indoor', lapangan.indoor),
    'tambahan', coalesce((
      select jsonb_agg(jsonb_build_object('nama', a.nama, 'qty', ba.qty, 'harga_satuan', ba.harga_satuan)
                       order by a.nama)
        from public.booking_addons ba join public.addons a on a.id = ba.addon_id
       where ba.booking_id = b.id), '[]'::jsonb),
    'pemesan', jsonb_build_object('nama', pemesan.nama, 'no_wa_samaran', private.samarkan_wa(pemesan.no_wa)),
    'wa_tujuan', wa_tujuan,
    'template_konfirmasi', private.nilai_pengaturan('template_wa_konfirmasi') #>> '{}'
  );
end;
$$;

-- Dijalankan pg_cron tiap menit ---------------------------------------------------------------

create function public.expire_bookings()
returns integer
language sql
security definer
set search_path = ''
as $$
  select private.lepas_yang_kedaluwarsa(null, null)
$$;

-- Izin ----------------------------------------------------------------------------------------

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated, service_role;

revoke all on function
  public.create_booking(uuid, uuid, date, integer, integer, text, text, text, jsonb, uuid, uuid),
  public.mark_wa_opened(text, text),
  public.confirm_booking(text),
  public.mark_paid(text, text, integer, text),
  public.reject_booking(text, text),
  public.extend_hold(text, integer),
  public.cancel_booking(text, text),
  public.get_booking_public(text, text),
  public.expire_bookings()
  from public, anon, authenticated;

grant execute on function
  public.create_booking(uuid, uuid, date, integer, integer, text, text, text, jsonb, uuid, uuid),
  public.mark_wa_opened(text, text),
  public.cancel_booking(text, text),
  public.get_booking_public(text, text)
  to anon, authenticated;

grant execute on function
  public.confirm_booking(text),
  public.mark_paid(text, text, integer, text),
  public.reject_booking(text, text),
  public.extend_hold(text, integer)
  to authenticated;

grant execute on all functions in schema public to service_role;
