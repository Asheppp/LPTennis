-- =============================================================================
-- LP Tennis — skema awal (Tahap 1, docs/PROMPT-SUPABASE.md)
-- Sesuai docs/PRD.md v0.4 §8 dan docs/PRD-ADMIN.md v0.2. Semua tabel memakai RLS.
-- Timestamp disimpan UTC (timestamptz); aturan jam memakai WIB (Asia/Jakarta).
-- =============================================================================

-- Fungsi bantu RLS dan trigger ditaruh di skema `private` yang tidak diekspos PostgREST.
create schema if not exists private;
grant usage on schema private to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Venue dan jadwal
-- -----------------------------------------------------------------------------

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nama text not null check (length(nama) between 2 and 120),
  kecamatan text not null,
  alamat text not null,
  kode_pos text,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  google_place_id text,
  jam_buka smallint check (jam_buka between 0 and 23),
  jam_tutup smallint check (jam_tutup between 1 and 24),
  jam_lampu text,
  parkir_mobil smallint not null default 0 check (parkir_mobil >= 0),
  parkir_motor smallint not null default 0 check (parkir_motor >= 0),
  parkir_catatan text,
  aturan text[] not null default '{}',
  catatan text,
  status text not null default 'draf'
    check (status in ('mitra', 'info_saja', 'instansi', 'draf')),
  prioritas_kemitraan smallint,
  terverifikasi boolean not null default false,
  bisa_booking boolean not null default false,
  unggulan boolean not null default false,
  urutan_unggulan smallint check (urutan_unggulan between 1 and 6),
  batas_reschedule_jam smallint not null default 24 check (batas_reschedule_jam >= 0),
  kebijakan_refund text,
  skema_biaya text not null default 'komisi' check (skema_biaya in ('komisi', 'langganan', 'gratis')),
  komisi_persen numeric(5, 2) not null default 0 check (komisi_persen between 0 and 100),
  biaya_langganan_bulanan integer not null default 0 check (biaya_langganan_bulanan >= 0),
  data_contoh boolean not null default false,
  dibuat_pada timestamptz not null default now(),
  check (jam_buka is null or jam_tutup is null or jam_tutup > jam_buka),
  check (not unggulan or urutan_unggulan is not null)
);
comment on table public.venues is 'Venue tenis. Publik hanya melihat status selain draf.';

-- Kontak resmi dipisah dari venues supaya publik hanya bisa membacanya setelah diverifikasi admin
-- (PRD §6 Keamanan, PRD-ADMIN AD-30).
create table public.venue_contacts (
  venue_id uuid primary key references public.venues (id) on delete cascade,
  kontak_resmi text not null,
  kontak_terverifikasi boolean not null default false,
  diverifikasi_oleh uuid references auth.users (id) on delete set null,
  diverifikasi_pada timestamptz
);

create table public.facilities (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  nama text not null
);

create table public.venue_facilities (
  venue_id uuid not null references public.venues (id) on delete cascade,
  facility_slug text not null references public.facilities (slug) on update cascade,
  primary key (venue_id, facility_slug)
);
create index venue_facilities_facility_idx on public.venue_facilities (facility_slug);

create table public.venue_photos (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  storage_path text not null,
  alt text not null,
  kategori text not null default 'lainnya'
    check (kategori in ('lapangan', 'parkir', 'ruang_ganti', 'lainnya')),
  urutan smallint not null default 1,
  kredit_nama text,
  kredit_url text,
  dibuat_pada timestamptz not null default now(),
  unique (venue_id, urutan)
);

create table public.courts (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  urutan smallint not null,
  nama text not null,
  permukaan text check (permukaan in ('hard_court', 'clay', 'rumput_sintetis')),
  indoor boolean not null default false,
  lampu boolean not null default false,
  aktif boolean not null default true,
  unique (venue_id, urutan),
  -- Dipakai FK komposit di bookings supaya lapangan pasti milik venue yang sama.
  unique (id, venue_id)
);

create table public.price_rules (
  id uuid primary key default gen_random_uuid(),
  court_id uuid not null references public.courts (id) on delete cascade,
  hari text not null check (hari in ('weekday', 'weekend')),
  jam_mulai smallint not null check (jam_mulai between 0 and 23),
  jam_selesai smallint not null check (jam_selesai between 1 and 24),
  harga_per_jam integer not null check (harga_per_jam >= 0),
  prime_time boolean not null default false,
  check (jam_selesai > jam_mulai),
  unique (court_id, hari, jam_mulai)
);

create table public.addons (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  nama text not null,
  harga integer not null check (harga >= 0),
  satuan text,
  aktif boolean not null default true,
  unique (venue_id, nama)
);

create table public.slot_blocks (
  id uuid primary key default gen_random_uuid(),
  court_id uuid not null references public.courts (id) on delete cascade,
  tanggal date not null,
  jam_mulai smallint not null check (jam_mulai between 0 and 23),
  jam_selesai smallint not null check (jam_selesai between 1 and 24),
  alasan text,
  dibuat_oleh uuid references auth.users (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  check (jam_selesai > jam_mulai)
);
create index slot_blocks_court_tanggal_idx on public.slot_blocks (court_id, tanggal);
create index slot_blocks_dibuat_oleh_idx on public.slot_blocks (dibuat_oleh);

-- -----------------------------------------------------------------------------
-- Pengguna dan pemesan
-- -----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nama text not null default '',
  peran text not null default 'pemain' check (peran in ('pemain', 'mitra', 'admin', 'pemantau')),
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now()
);

create table public.venue_members (
  venue_id uuid not null references public.venues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  peran text not null default 'pemilik' check (peran in ('pemilik', 'staf')),
  dibuat_pada timestamptz not null default now(),
  primary key (venue_id, user_id)
);
create index venue_members_user_idx on public.venue_members (user_id);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  -- Format 62…; NULL setelah data pribadi dihapus (PRD-ADMIN AD-25).
  no_wa text check (no_wa ~ '^62[0-9]{8,13}$'),
  nama text,
  email text,
  user_id uuid references auth.users (id) on delete set null,
  persetujuan_pada timestamptz,
  booking_pertama_pada timestamptz,
  dihapus_pada timestamptz,
  dibuat_pada timestamptz not null default now(),
  check (dihapus_pada is not null or (no_wa is not null and nama is not null))
);
create unique index customers_no_wa_key on public.customers (no_wa) where no_wa is not null;
create index customers_user_idx on public.customers (user_id);

create table public.venue_applications (
  id uuid primary key default gen_random_uuid(),
  nama_pemilik text not null,
  no_wa text not null,
  email text not null,
  nama_venue text not null,
  kecamatan text not null,
  alamat text not null,
  jumlah_lapangan smallint check (jumlah_lapangan > 0),
  status text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak')),
  venue_id uuid references public.venues (id) on delete set null,
  ditinjau_oleh uuid references auth.users (id) on delete set null,
  ditinjau_pada timestamptz,
  catatan text,
  dibuat_pada timestamptz not null default now(),
  check (status <> 'ditolak' or coalesce(length(trim(catatan)), 0) > 0)
);
create index venue_applications_status_idx on public.venue_applications (status, dibuat_pada);
create index venue_applications_venue_idx on public.venue_applications (venue_id);
create index venue_applications_peninjau_idx on public.venue_applications (ditinjau_oleh);

-- -----------------------------------------------------------------------------
-- Booking dan pembayaran
-- -----------------------------------------------------------------------------

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique check (kode ~ '^LPT-[A-Z0-9]{5,8}$'),
  akses_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  customer_id uuid references public.customers (id) on delete restrict,
  venue_id uuid not null references public.venues (id) on delete restrict,
  court_id uuid not null,
  tanggal date not null,
  -- dikunci: slot ditahan; menunggu_bayar: pembayaran dibuat. Keduanya berakhir di dikunci_sampai.
  status text not null default 'dikunci'
    check (status in ('dikunci', 'menunggu_bayar', 'lunas', 'batal', 'selesai', 'hangus')),
  total integer not null check (total >= 0),
  dikunci_sampai timestamptz,
  sumber text not null default 'online' check (sumber in ('online', 'walk_in')),
  visitor_id uuid,
  session_id uuid,
  check_in_pada timestamptz,
  rutin_id uuid,
  dibuat_pada timestamptz not null default now(),
  foreign key (court_id, venue_id) references public.courts (id, venue_id) on delete restrict,
  unique (id, court_id, tanggal),
  check (status not in ('dikunci', 'menunggu_bayar') or dikunci_sampai is not null),
  check (sumber = 'walk_in' or customer_id is not null)
);
create index bookings_venue_tanggal_idx on public.bookings (venue_id, tanggal);
create index bookings_court_tanggal_idx on public.bookings (court_id, tanggal);
create index bookings_status_idx on public.bookings (status, tanggal);
create index bookings_customer_idx on public.bookings (customer_id);
create index bookings_dibuat_idx on public.bookings (dibuat_pada);
create index bookings_kunci_idx on public.bookings (dikunci_sampai)
  where status in ('dikunci', 'menunggu_bayar');
create index bookings_session_idx on public.bookings (session_id) where session_id is not null;

-- Satu baris per jam yang dipakai booking aktif. Unique (court_id, tanggal, jam) mencegah booking
-- ganda; baris dihapus saat booking batal/hangus sehingga jamnya bisa dipesan lagi.
create table public.booking_slots (
  booking_id uuid not null,
  court_id uuid not null,
  tanggal date not null,
  jam smallint not null check (jam between 0 and 23),
  harga integer not null default 0 check (harga >= 0),
  prime_time boolean not null default false,
  primary key (booking_id, jam),
  unique (court_id, tanggal, jam),
  foreign key (booking_id, court_id, tanggal)
    references public.bookings (id, court_id, tanggal) on delete cascade on update cascade
);

create table public.booking_addons (
  booking_id uuid not null references public.bookings (id) on delete cascade,
  addon_id uuid not null references public.addons (id) on delete restrict,
  qty smallint not null check (qty > 0),
  harga_satuan integer not null check (harga_satuan >= 0),
  primary key (booking_id, addon_id)
);
create index booking_addons_addon_idx on public.booking_addons (addon_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  metode text not null,
  status text not null default 'menunggu' check (status in ('menunggu', 'lunas', 'gagal', 'kedaluwarsa')),
  gateway_ref text,
  jumlah integer not null check (jumlah >= 0),
  dibuat_pada timestamptz not null default now(),
  dibayar_pada timestamptz
);
create index payments_booking_idx on public.payments (booking_id);
create index payments_status_idx on public.payments (status, dibayar_pada);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  jumlah integer not null check (jumlah >= 0),
  alasan text not null,
  status text not null default 'menunggu'
    check (status in ('menunggu', 'diproses', 'selesai', 'ditolak')),
  diproses_oleh uuid references auth.users (id) on delete set null,
  dibuat_pada timestamptz not null default now(),
  selesai_pada timestamptz
);
create index refunds_booking_idx on public.refunds (booking_id);
create index refunds_status_idx on public.refunds (status);
create index refunds_pemroses_idx on public.refunds (diproses_oleh);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete restrict,
  periode_mulai date not null,
  periode_selesai date not null,
  jumlah integer not null check (jumlah >= 0),
  status text not null default 'menunggu' check (status in ('menunggu', 'diproses', 'dicairkan')),
  dibuat_pada timestamptz not null default now(),
  dicairkan_pada timestamptz,
  check (periode_selesai >= periode_mulai),
  unique (venue_id, periode_mulai)
);

-- -----------------------------------------------------------------------------
-- Rekap pengunjung (PRD-ADMIN §5)
-- -----------------------------------------------------------------------------

create table public.analytics_events (
  id bigint generated always as identity primary key,
  terjadi_pada timestamptz not null default now(),
  visitor_id uuid,
  session_id uuid,
  nama_event text not null check (nama_event in (
    'page_view', 'search', 'filter_apply', 'venue_view', 'slot_select', 'checkout_start',
    'booking_hold', 'payment_success', 'booking_cancel'
  )),
  path text,
  venue_id uuid references public.venues (id) on delete set null,
  referrer_domain text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  sumber text,
  properti jsonb not null default '{}'::jsonb,
  perangkat text check (perangkat in ('hp', 'tablet', 'desktop')),
  browser text,
  kota text,
  customer_id uuid references public.customers (id) on delete set null
);
create index analytics_events_waktu_idx on public.analytics_events (terjadi_pada);
create index analytics_events_visitor_idx on public.analytics_events (visitor_id, terjadi_pada);
create index analytics_events_session_idx on public.analytics_events (session_id);
create index analytics_events_venue_idx on public.analytics_events (venue_id, terjadi_pada);
create index analytics_events_customer_idx on public.analytics_events (customer_id);

-- pengunjung_unik hanya berlaku untuk satu hari itu (tidak boleh dijumlah antarhari).
create table public.daily_stats (
  id bigint generated always as identity primary key,
  tanggal date not null,
  venue_id uuid references public.venues (id) on delete cascade,
  sumber text,
  perangkat text,
  kunjungan integer not null default 0,
  pengunjung_unik integer not null default 0,
  tampilan_halaman integer not null default 0,
  tampilan_venue integer not null default 0,
  booking_dibuat integer not null default 0,
  booking_lunas integer not null default 0,
  pendapatan bigint not null default 0,
  diperbarui_pada timestamptz not null default now(),
  unique nulls not distinct (tanggal, venue_id, sumber, perangkat)
);
create index daily_stats_venue_idx on public.daily_stats (venue_id, tanggal);

create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  aksi text not null,
  objek text not null,
  objek_id text,
  -- Untuk customers, nilai nama/no_wa/email tidak disimpan (PRD-ADMIN §9).
  data_sebelum jsonb,
  data_sesudah jsonb,
  terjadi_pada timestamptz not null default now()
);
create index admin_audit_log_waktu_idx on public.admin_audit_log (terjadi_pada);
create index admin_audit_log_user_idx on public.admin_audit_log (user_id);
create index admin_audit_log_objek_idx on public.admin_audit_log (objek, objek_id);

-- Index foreign key lain (dibutuhkan untuk join dan saran advisor Supabase).
create index venue_photos_venue_idx on public.venue_photos (venue_id);
create index courts_venue_idx on public.courts (venue_id);
create index price_rules_court_idx on public.price_rules (court_id);
create index addons_venue_idx on public.addons (venue_id);
create index venue_contacts_verifikator_idx on public.venue_contacts (diverifikasi_oleh);
create index payouts_venue_idx on public.payouts (venue_id);

-- -----------------------------------------------------------------------------
-- Fungsi bantu (security definer, search_path kosong)
-- -----------------------------------------------------------------------------

create function private.peran_saya()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.peran from public.profiles p where p.id = auth.uid() and p.aktif
$$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.peran_saya() = 'admin', false)
$$;

-- Admin atau pemantau (hanya baca).
create function private.is_staf_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.peran_saya() in ('admin', 'pemantau'), false)
$$;

create function private.is_anggota_venue(p_venue_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.venue_members m
    join public.profiles p on p.id = m.user_id
    where m.venue_id = p_venue_id and m.user_id = auth.uid() and p.aktif
  )
$$;

create function private.venue_tayang(p_venue_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.venues v where v.id = p_venue_id and v.status <> 'draf')
$$;

create function private.venue_dari_court(p_court_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.venue_id from public.courts c where c.id = p_court_id
$$;

create function private.venue_dari_booking(p_booking_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select b.venue_id from public.bookings b where b.id = p_booking_id
$$;

-- true bila request berasal dari pengguna login biasa (bukan service role / SQL langsung).
create function private.request_pengguna()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'role', '') = 'authenticated'
$$;

-- -----------------------------------------------------------------------------
-- Trigger
-- -----------------------------------------------------------------------------

-- Profil dibuat otomatis untuk setiap user baru. Peran selalu 'pemain'; peran lain hanya bisa
-- diberikan admin atau skrip server (tidak pernah dari metadata yang diisi pengguna).
create function private.buat_profil_user_baru()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nama)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'nama', ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger buat_profil_user_baru
  after insert on auth.users
  for each row execute function private.buat_profil_user_baru();

-- Pengguna hanya boleh mengubah nama profilnya; peran dan status aktif hanya oleh admin.
create function private.jaga_kolom_profil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.request_pengguna() and not private.is_admin()
     and (new.peran is distinct from old.peran or new.aktif is distinct from old.aktif
          or new.id is distinct from old.id) then
    raise exception 'Hanya admin yang bisa mengubah peran atau status akun.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger jaga_kolom_profil
  before update on public.profiles
  for each row execute function private.jaga_kolom_profil();

-- Mitra boleh mengubah profil venue miliknya, tetapi tidak status, verifikasi, booking, unggulan,
-- data contoh, slug, atau skema biaya (PRD-ADMIN AD-30, AD-31).
create function private.jaga_kolom_venue()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.request_pengguna() and not private.is_admin()
     and (new.slug is distinct from old.slug
          or new.status is distinct from old.status
          or new.terverifikasi is distinct from old.terverifikasi
          or new.bisa_booking is distinct from old.bisa_booking
          or new.unggulan is distinct from old.unggulan
          or new.urutan_unggulan is distinct from old.urutan_unggulan
          or new.data_contoh is distinct from old.data_contoh
          or new.skema_biaya is distinct from old.skema_biaya
          or new.komisi_persen is distinct from old.komisi_persen
          or new.biaya_langganan_bulanan is distinct from old.biaya_langganan_bulanan) then
    raise exception 'Kolom ini hanya bisa diubah admin.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger jaga_kolom_venue
  before update on public.venues
  for each row execute function private.jaga_kolom_venue();

-- Kontak yang diubah mitra harus diverifikasi ulang oleh admin.
create function private.jaga_kontak_venue()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.request_pengguna() and not private.is_admin() then
    if tg_op = 'INSERT' or new.kontak_resmi is distinct from old.kontak_resmi then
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

create trigger jaga_kontak_venue
  before insert or update on public.venue_contacts
  for each row execute function private.jaga_kontak_venue();

-- -----------------------------------------------------------------------------
-- Ketersediaan slot untuk publik (tanpa data pemesan)
-- -----------------------------------------------------------------------------

-- Hanya hari ini (WIB) dan sesudahnya; kunci yang sudah lewat dianggap kosong.
create function private.baris_ketersediaan_slot()
returns table (court_id uuid, tanggal date, jam smallint, status text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.court_id, s.tanggal, s.jam,
         case when b.status in ('lunas', 'selesai') then 'terisi' else 'dikunci' end
  from public.booking_slots s
  join public.bookings b on b.id = s.booking_id
  join public.venues v on v.id = b.venue_id
  where v.status <> 'draf'
    and s.tanggal >= (now() at time zone 'Asia/Jakarta')::date
    and (b.status in ('lunas', 'selesai')
         or (b.status in ('dikunci', 'menunggu_bayar') and b.dikunci_sampai > now()))
  union all
  select k.court_id, k.tanggal, j::smallint, 'diblokir'
  from public.slot_blocks k
  join public.courts c on c.id = k.court_id
  join public.venues v on v.id = c.venue_id
  cross join lateral generate_series(k.jam_mulai, k.jam_selesai - 1) as j
  where v.status <> 'draf'
    and k.tanggal >= (now() at time zone 'Asia/Jakarta')::date
$$;

create view public.slot_availability
with (security_invoker = true)
as select * from private.baris_ketersediaan_slot();
comment on view public.slot_availability is
  'Jam yang tidak tersedia (terisi, dikunci, diblokir) mulai hari ini WIB, tanpa data pemesan.';

grant select on public.slot_availability to anon, authenticated;

-- Izin fungsi bantu: dipanggil oleh kebijakan RLS dan view atas nama anon/authenticated.
revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------

alter table public.venues enable row level security;
alter table public.venue_contacts enable row level security;
alter table public.facilities enable row level security;
alter table public.venue_facilities enable row level security;
alter table public.venue_photos enable row level security;
alter table public.courts enable row level security;
alter table public.price_rules enable row level security;
alter table public.addons enable row level security;
alter table public.slot_blocks enable row level security;
alter table public.profiles enable row level security;
alter table public.venue_members enable row level security;
alter table public.customers enable row level security;
alter table public.venue_applications enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_slots enable row level security;
alter table public.booking_addons enable row level security;
alter table public.payments enable row level security;
alter table public.refunds enable row level security;
alter table public.payouts enable row level security;
alter table public.analytics_events enable row level security;
alter table public.daily_stats enable row level security;
alter table public.admin_audit_log enable row level security;

-- Pengunjung anonim tidak pernah menulis langsung; penulisan lewat RPC/server.
revoke insert, update, delete, truncate on all tables in schema public from anon;
-- Data pribadi dan rekap: tertutup total untuk anon.
revoke all on public.customers, public.bookings, public.booking_slots, public.booking_addons,
  public.payments, public.refunds, public.payouts, public.analytics_events, public.daily_stats,
  public.admin_audit_log, public.venue_applications, public.profiles, public.venue_members,
  public.slot_blocks
  from anon;

-- venues -----------------------------------------------------------------------
create policy "venue tayang terbaca publik" on public.venues
  for select to anon, authenticated
  using (status <> 'draf'
         or (select private.is_staf_admin())
         or (select private.is_anggota_venue(id)));
create policy "admin menambah venue" on public.venues
  for insert to authenticated with check ((select private.is_admin()));
create policy "admin atau mitra mengubah venue" on public.venues
  for update to authenticated
  using ((select private.is_admin()) or (select private.is_anggota_venue(id)))
  with check ((select private.is_admin()) or (select private.is_anggota_venue(id)));
create policy "admin menghapus venue" on public.venues
  for delete to authenticated using ((select private.is_admin()));

-- venue_contacts ---------------------------------------------------------------
create policy "kontak terverifikasi terbaca publik" on public.venue_contacts
  for select to anon, authenticated
  using ((kontak_terverifikasi and (select private.venue_tayang(venue_id)))
         or (select private.is_staf_admin())
         or (select private.is_anggota_venue(venue_id)));
create policy "admin atau mitra mengelola kontak" on public.venue_contacts
  for all to authenticated
  using ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)))
  with check ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)));

-- facilities -------------------------------------------------------------------
create policy "fasilitas terbaca publik" on public.facilities
  for select to anon, authenticated using (true);
create policy "admin mengelola fasilitas" on public.facilities
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- tabel anak venue: venue_facilities, venue_photos, courts, addons ------------------
create policy "fasilitas venue terbaca publik" on public.venue_facilities
  for select to anon, authenticated
  using ((select private.venue_tayang(venue_id)) or (select private.is_staf_admin())
         or (select private.is_anggota_venue(venue_id)));
create policy "admin atau mitra mengelola fasilitas venue" on public.venue_facilities
  for all to authenticated
  using ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)))
  with check ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)));

create policy "foto venue terbaca publik" on public.venue_photos
  for select to anon, authenticated
  using ((select private.venue_tayang(venue_id)) or (select private.is_staf_admin())
         or (select private.is_anggota_venue(venue_id)));
create policy "admin atau mitra mengelola foto" on public.venue_photos
  for all to authenticated
  using ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)))
  with check ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)));

create policy "lapangan terbaca publik" on public.courts
  for select to anon, authenticated
  using ((select private.venue_tayang(venue_id)) or (select private.is_staf_admin())
         or (select private.is_anggota_venue(venue_id)));
create policy "admin atau mitra mengelola lapangan" on public.courts
  for all to authenticated
  using ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)))
  with check ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)));

create policy "add-on terbaca publik" on public.addons
  for select to anon, authenticated
  using ((select private.venue_tayang(venue_id)) or (select private.is_staf_admin())
         or (select private.is_anggota_venue(venue_id)));
create policy "admin atau mitra mengelola add-on" on public.addons
  for all to authenticated
  using ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)))
  with check ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)));

-- price_rules (lewat court) -----------------------------------------------------
create policy "harga terbaca publik" on public.price_rules
  for select to anon, authenticated
  using ((select private.venue_tayang(private.venue_dari_court(court_id)))
         or (select private.is_staf_admin())
         or (select private.is_anggota_venue(private.venue_dari_court(court_id))));
create policy "admin atau mitra mengelola harga" on public.price_rules
  for all to authenticated
  using ((select private.is_admin())
         or (select private.is_anggota_venue(private.venue_dari_court(court_id))))
  with check ((select private.is_admin())
              or (select private.is_anggota_venue(private.venue_dari_court(court_id))));

-- slot_blocks (publik membaca lewat slot_availability) -----------------------------
create policy "admin atau mitra membaca blokir" on public.slot_blocks
  for select to authenticated
  using ((select private.is_staf_admin())
         or (select private.is_anggota_venue(private.venue_dari_court(court_id))));
create policy "admin atau mitra mengelola blokir" on public.slot_blocks
  for all to authenticated
  using ((select private.is_admin())
         or (select private.is_anggota_venue(private.venue_dari_court(court_id))))
  with check ((select private.is_admin())
              or (select private.is_anggota_venue(private.venue_dari_court(court_id))));

-- profiles -----------------------------------------------------------------------
create policy "membaca profil sendiri atau sebagai admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staf_admin()));
create policy "mengubah profil sendiri atau sebagai admin" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));

-- venue_members ------------------------------------------------------------------
create policy "membaca keanggotaan sendiri atau sebagai admin" on public.venue_members
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staf_admin()));
create policy "admin mengelola keanggotaan" on public.venue_members
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- customers: hanya admin (mitra mendapat nama pemesan lewat RPC di Tahap 4) --------------
create policy "admin membaca pemesan" on public.customers
  for select to authenticated using ((select private.is_admin()));
create policy "admin mengubah pemesan" on public.customers
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- venue_applications: penulisan lewat server action (Tahap 4) ----------------------------
create policy "admin membaca pengajuan" on public.venue_applications
  for select to authenticated using ((select private.is_staf_admin()));
create policy "admin memproses pengajuan" on public.venue_applications
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- bookings dan turunannya: pembuatan lewat RPC hold_slots (Tahap 3) ----------------------
create policy "admin atau mitra membaca booking" on public.bookings
  for select to authenticated
  using ((select private.is_staf_admin()) or (select private.is_anggota_venue(venue_id)));
create policy "admin atau mitra mengubah booking" on public.bookings
  for update to authenticated
  using ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)))
  with check ((select private.is_admin()) or (select private.is_anggota_venue(venue_id)));

create policy "admin atau mitra membaca slot booking" on public.booking_slots
  for select to authenticated
  using ((select private.is_staf_admin())
         or (select private.is_anggota_venue(private.venue_dari_booking(booking_id))));

create policy "admin atau mitra membaca add-on booking" on public.booking_addons
  for select to authenticated
  using ((select private.is_staf_admin())
         or (select private.is_anggota_venue(private.venue_dari_booking(booking_id))));

create policy "admin atau mitra membaca pembayaran" on public.payments
  for select to authenticated
  using ((select private.is_staf_admin())
         or (select private.is_anggota_venue(private.venue_dari_booking(booking_id))));

create policy "admin atau mitra membaca refund" on public.refunds
  for select to authenticated
  using ((select private.is_staf_admin())
         or (select private.is_anggota_venue(private.venue_dari_booking(booking_id))));
create policy "admin mengelola refund" on public.refunds
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "admin atau mitra membaca pencairan" on public.payouts
  for select to authenticated
  using ((select private.is_staf_admin()) or (select private.is_anggota_venue(venue_id)));
create policy "admin mengelola pencairan" on public.payouts
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- rekap: hanya admin; pemantau membaca lewat RPC admin (Tahap 6) --------------------------
create policy "admin membaca event kunjungan" on public.analytics_events
  for select to authenticated using ((select private.is_admin()));
create policy "admin membaca ringkasan harian" on public.daily_stats
  for select to authenticated using ((select private.is_admin()));
create policy "admin membaca log" on public.admin_audit_log
  for select to authenticated using ((select private.is_admin()));
