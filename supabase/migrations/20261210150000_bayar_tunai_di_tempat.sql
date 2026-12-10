-- =============================================================================
-- Bayar tunai di tempat (keputusan pemilik project 2026-12-10, pilihan 1).
-- Cara bayar: QRIS (lewat chat WhatsApp) atau tunai ke pengelola saat datang.
-- Booking yang dikonfirmasi "bayar tunai di tempat" ditahan sampai 30 menit setelah jam mulai
-- (toleransi terlambat), bukan 2 jam sebelum main. Saat pemain datang dan membayar, pengelola
-- menandai lunas (metode tunai). Bila tidak datang, jam dilepas otomatis oleh expire_bookings.
-- =============================================================================

alter table public.bookings
  add column bayar_di_tempat boolean not null default false;

-- Konfirmasi tersedia + bayar tunai di venue (admin / mitra venue itu) ------------------------
create function public.confirm_booking_tunai(p_kode text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.bookings := private.ambil_booking_kelola(p_kode);
  batas timestamptz := private.waktu_main(b.tanggal, b.jam_mulai) + interval '30 minutes';
begin
  if b.status <> 'menunggu_konfirmasi' or b.ditahan_sampai <= now() then
    raise exception 'STATUS_TIDAK_SESUAI'
      using detail = 'Hanya booking yang menunggu konfirmasi dan belum lewat batas yang bisa dikonfirmasi.';
  end if;
  if batas <= now() then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Jam main booking ini sudah lewat.';
  end if;

  update public.bookings
     set status = 'menunggu_bayar', ditahan_sampai = batas, bayar_di_tempat = true,
         dikonfirmasi_pada = now(), dikonfirmasi_oleh = auth.uid()
   where id = b.id
  returning * into b;
  perform private.catat_event_booking('booking_confirmed', b, jsonb_build_object('tunai', true));
  return b.ditahan_sampai;
end;
$$;

revoke all on function public.confirm_booking_tunai(text) from public, anon, authenticated;
grant execute on function public.confirm_booking_tunai(text) to authenticated, service_role;

-- Antrian mitra: tambah penanda bayar_di_tempat (tipe kembalian berubah, jadi dibuat ulang) ---
drop function public.mitra_antrian(uuid);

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
  dibuat_pada timestamptz,
  bayar_di_tempat boolean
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
         b.status, b.ditahan_sampai, b.wa_dibuka_pada, b.dibuat_pada, b.bayar_di_tempat
    from public.bookings b
    join public.customers cu on cu.id = b.customer_id
    join public.courts c on c.id = b.court_id
   where b.venue_id = p_venue
     and b.status in ('menunggu_konfirmasi', 'menunggu_bayar')
   order by b.ditahan_sampai nulls last, b.dibuat_pada;
end;
$$;

revoke all on function public.mitra_antrian(uuid) from public, anon, authenticated;
grant execute on function public.mitra_antrian(uuid) to authenticated, service_role;

-- Data booking publik: tambah bayar_di_tempat (tipe kembalian tetap jsonb) ---------------------
create or replace function public.get_booking_public(p_kode text, p_token_or_wa text)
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
    'bayar_di_tempat', b.bayar_di_tempat,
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

-- Hanya lewat server (sama seperti migrasi rpc_pemain_lewat_server).
revoke all on function public.get_booking_public(text, text) from public, anon, authenticated;
grant execute on function public.get_booking_public(text, text) to service_role;

-- Template pesan untuk konfirmasi bayar tunai di tempat ----------------------------------------
insert into public.settings (kunci, nilai) values
  ('template_wa_tunai', to_jsonb(
$t$Halo {nama}, booking {kode} di {venue} tersedia:
{tanggal}, {jam} ({durasi} jam), {lapangan}.

Total: {total}
Bayar tunai ke pengelola saat datang. Jam ditahan sampai {batas_bayar}; lewat dari itu jam dilepas.

Setelah membayar, e-tiket akan dikirim di chat ini. Terima kasih!$t$::text))
on conflict (kunci) do nothing;

-- Dashboard mitra ikut membaca template tunai.
create or replace function public.mitra_teks_wa()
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
     'template_wa_tunai', 'template_wa_lunas', 'template_wa_tolak', 'template_wa_batal',
     'template_wa_pengingat', 'batas_konfirmasi_menit', 'batas_bayar_menit',
     'batas_bayar_sebelum_main_menit'
   );
  return hasil;
end;
$$;
