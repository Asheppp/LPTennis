-- Tahap 7: akun pemain opsional (PRD F-12).
-- Pemain masuk dengan magic link email atau Google. Booking tamu ditautkan ke akun setelah nomor
-- WhatsApp terbukti milik pemain: server mengirim kode 6 digit lewat Notifier (saat ini simulasi
-- di layar), pemain memasukkannya, lalu customers.user_id diisi. Tanpa bukti itu siapa pun bisa
-- mengetik nomor orang lain dan membaca riwayat bookingnya.

create table public.wa_verifikasi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  no_wa text not null check (no_wa ~ '^62[0-9]{8,13}$'),
  kode_hash text not null,
  percobaan smallint not null default 0,
  kedaluwarsa_pada timestamptz not null,
  dibuat_pada timestamptz not null default now()
);
create index wa_verifikasi_user_idx on public.wa_verifikasi (user_id, dibuat_pada desc);

-- Hanya lewat fungsi di bawah; tidak ada policy sehingga anon/authenticated tidak bisa membaca.
alter table public.wa_verifikasi enable row level security;
revoke all on public.wa_verifikasi from anon, authenticated;
grant all on public.wa_verifikasi to service_role;

create function private.wajib_pemain()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'BELUM_MASUK' using detail = 'Masuk dulu untuk membuka akun pemain.';
  end if;
  if not exists (select 1 from public.profiles p where p.id = uid and p.peran = 'pemain' and p.aktif) then
    raise exception 'TIDAK_BERHAK' using detail = 'Fitur ini hanya untuk akun pemain.';
  end if;
  return uid;
end;
$$;

-- Buat kode verifikasi nomor WA. Dipanggil server (service_role) setelah memeriksa sesi pemain,
-- karena kodenya dikirim lewat Notifier dan tidak boleh dibalas langsung ke peramban.
create function public.pemain_minta_kode_wa(p_user uuid, p_no_wa text)
returns table (kode text, no_wa text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  wa text := private.normalisasi_wa(p_no_wa);
  -- Acak kriptografis, bukan random().
  k text := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000))::text, 6, '0');
begin
  if not exists (select 1 from public.profiles p where p.id = p_user and p.peran = 'pemain' and p.aktif) then
    raise exception 'TIDAK_BERHAK' using detail = 'Fitur ini hanya untuk akun pemain.';
  end if;
  if wa is null then
    raise exception 'DATA_PEMESAN_TIDAK_VALID' using detail = 'Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890.';
  end if;
  if (select count(*) from public.wa_verifikasi v
       where v.user_id = p_user and v.dibuat_pada > now() - interval '1 hour') >= 5 then
    raise exception 'TERLALU_SERING' using detail = 'Terlalu banyak permintaan kode. Coba lagi satu jam lagi.';
  end if;
  if exists (select 1 from public.customers c
              where c.no_wa = wa and c.user_id is not null and c.user_id <> p_user) then
    raise exception 'WA_SUDAH_DITAUTKAN' using detail = 'Nomor ini sudah tertaut ke akun lain.';
  end if;

  -- Kode lama untuk user ini tidak berlaku lagi (baris disimpan sehari untuk batas permintaan).
  update public.wa_verifikasi v set kedaluwarsa_pada = now()
   where v.user_id = p_user and v.kedaluwarsa_pada > now();
  delete from public.wa_verifikasi v where v.dibuat_pada < now() - interval '1 day';
  insert into public.wa_verifikasi (user_id, no_wa, kode_hash, kedaluwarsa_pada)
  values (p_user, wa, encode(extensions.digest(p_user::text || ':' || k, 'sha256'), 'hex'),
          now() + interval '10 minutes');
  return query select k, wa;
end;
$$;

-- Cocokkan kode lalu tautkan pemesan dengan nomor itu ke akun. Satu akun satu nomor WA.
-- Kode salah dibalas sebagai hasil (bukan exception) supaya hitungan percobaan tersimpan.
create function public.pemain_tautkan_wa(p_kode text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.wajib_pemain();
  ver public.wa_verifikasi;
  nama_profil text;
  jumlah integer;
begin
  select * into ver from public.wa_verifikasi v
   where v.user_id = uid and v.kedaluwarsa_pada > now()
   order by v.dibuat_pada desc limit 1
   for update;
  if not found then
    raise exception 'KODE_KEDALUWARSA' using detail = 'Kode tidak berlaku lagi. Minta kode baru.';
  end if;
  if ver.percobaan >= 5 then
    raise exception 'KODE_KEDALUWARSA' using detail = 'Terlalu banyak kode salah. Minta kode baru.';
  end if;
  if encode(extensions.digest(uid::text || ':' || trim(coalesce(p_kode, '')), 'sha256'), 'hex') <> ver.kode_hash then
    update public.wa_verifikasi set percobaan = percobaan + 1 where id = ver.id;
    return jsonb_build_object('ok', false, 'sisa_percobaan', 4 - ver.percobaan);
  end if;

  if exists (select 1 from public.customers c
              where c.no_wa = ver.no_wa and c.user_id is not null and c.user_id <> uid) then
    raise exception 'WA_SUDAH_DITAUTKAN' using detail = 'Nomor ini sudah tertaut ke akun lain.';
  end if;

  -- Lepas nomor lama, lalu tautkan (atau buat) pemesan dengan nomor ini.
  update public.customers set user_id = null where user_id = uid and no_wa is distinct from ver.no_wa;
  select nullif(trim(p.nama), '') into nama_profil from public.profiles p where p.id = uid;
  insert into public.customers (no_wa, nama, user_id)
  values (ver.no_wa, coalesce(nama_profil, 'Pemain'), uid)
  on conflict (no_wa) where no_wa is not null
  do update set user_id = uid;
  update public.wa_verifikasi v set kedaluwarsa_pada = now() where v.user_id = uid and v.kedaluwarsa_pada > now();

  select count(*) into jumlah
    from public.bookings b join public.customers c on c.id = b.customer_id
   where c.user_id = uid;
  return jsonb_build_object('ok', true, 'no_wa', ver.no_wa, 'jumlah_booking', jumlah);
end;
$$;

create function public.pemain_lepas_wa()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.wajib_pemain();
begin
  update public.customers set user_id = null where user_id = uid;
end;
$$;

-- Profil singkat untuk halaman Akun dan isian otomatis checkout.
create function public.pemain_profil()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := private.wajib_pemain();
begin
  return (
    select jsonb_build_object(
      'nama', p.nama,
      'email', u.email,
      'no_wa', (select c.no_wa from public.customers c where c.user_id = uid and c.no_wa is not null limit 1)
    )
    from public.profiles p join auth.users u on u.id = p.id
    where p.id = uid
  );
end;
$$;

-- Riwayat booking gabungan (semua booking dari nomor WA yang tertaut), terbaru dulu.
create function public.pemain_booking_saya()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := private.wajib_pemain();
begin
  return coalesce((
    select jsonb_agg(baris order by (baris ->> 'tanggal') desc, (baris ->> 'jam_mulai')::integer desc)
    from (
      select jsonb_build_object(
        'kode', b.kode,
        'akses_token', b.akses_token,
        'status', b.status,
        'tanggal', b.tanggal,
        'jam_mulai', (select min(s.jam) from public.booking_slots s where s.booking_id = b.id),
        'durasi', (select count(*) from public.booking_slots s where s.booking_id = b.id),
        'total', b.total,
        'venue', v.nama,
        'venue_slug', v.slug,
        'lapangan', ct.nama,
        'dibuat_pada', b.dibuat_pada
      ) as baris
      from public.bookings b
      join public.customers c on c.id = b.customer_id
      join public.venues v on v.id = b.venue_id
      join public.courts ct on ct.id = b.court_id
      where c.user_id = uid
      order by b.tanggal desc
      limit 200
    ) t
  ), '[]'::jsonb);
end;
$$;

revoke all on function private.wajib_pemain() from public, anon;
grant execute on function private.wajib_pemain() to authenticated, service_role;

revoke all on function public.pemain_minta_kode_wa(uuid, text) from public, anon, authenticated;
grant execute on function public.pemain_minta_kode_wa(uuid, text) to service_role;

revoke all on function public.pemain_tautkan_wa(text) from public, anon;
grant execute on function public.pemain_tautkan_wa(text) to authenticated, service_role;
revoke all on function public.pemain_lepas_wa() from public, anon;
grant execute on function public.pemain_lepas_wa() to authenticated, service_role;
revoke all on function public.pemain_profil() from public, anon;
grant execute on function public.pemain_profil() to authenticated, service_role;
revoke all on function public.pemain_booking_saya() from public, anon;
grant execute on function public.pemain_booking_saya() to authenticated, service_role;
