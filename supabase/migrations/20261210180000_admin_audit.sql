-- =============================================================================
-- Log aktivitas admin (PROMPT-SUPABASE Tahap 6, PRD-ADMIN AD-37 dan §9).
-- 1. Trigger audit di tabel penting: setiap perubahan oleh pengguna login (admin/mitra) dicatat
--    dengan data sebelum → sesudah (hanya kolom yang berubah). Perubahan oleh sistem (cron,
--    server action pemain dengan secret key) tidak dicatat di sini.
-- 2. Nama, nomor WA, dan email pemesan tidak pernah disalin ke log.
-- 3. private.tulis_log() untuk aksi baca/ekspor data pribadi dan aksi admin lewat server.
-- =============================================================================

create function private.tulis_log(
  p_aksi text,
  p_objek text,
  p_objek_id text,
  p_sebelum jsonb default null,
  p_sesudah jsonb default null,
  p_user uuid default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_audit_log (user_id, aksi, objek, objek_id, data_sebelum, data_sesudah)
  values (coalesce(p_user, auth.uid()), p_aksi, p_objek, p_objek_id, p_sebelum, p_sesudah)
$$;

create function private.catat_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  sebelum jsonb;
  sesudah jsonb;
  -- Kolom yang tidak boleh masuk log: data pribadi pemesan dan token akses booking.
  disembunyikan text[] := array['nama', 'no_wa', 'email', 'akses_token'];
  kunci_id text;
begin
  if auth.uid() is null then
    return null;
  end if;

  if tg_op in ('UPDATE', 'DELETE') then
    sebelum := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    sesudah := to_jsonb(new);
  end if;
  kunci_id := coalesce(sesudah ->> 'id', sebelum ->> 'id', sesudah ->> 'kunci', sebelum ->> 'kunci',
                       sesudah ->> 'venue_id', sebelum ->> 'venue_id');

  if tg_table_name = 'customers' or tg_table_name = 'bookings' then
    sebelum := sebelum - disembunyikan;
    sesudah := sesudah - disembunyikan;
  end if;

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, sebelum -> k), jsonb_object_agg(k, sesudah -> k)
      into sebelum, sesudah
      from jsonb_object_keys(sesudah) k
     where sebelum -> k is distinct from sesudah -> k;
    if sesudah is null then
      return null;
    end if;
  end if;

  perform private.tulis_log(lower(tg_op), tg_table_name, kunci_id, sebelum, sesudah);
  return null;
end;
$$;

create trigger audit_venues after insert or update or delete on public.venues
  for each row execute function private.catat_audit();
create trigger audit_venue_contacts after insert or update or delete on public.venue_contacts
  for each row execute function private.catat_audit();
create trigger audit_venue_members after insert or update or delete on public.venue_members
  for each row execute function private.catat_audit();
create trigger audit_venue_applications after insert or update or delete on public.venue_applications
  for each row execute function private.catat_audit();
create trigger audit_bookings after insert or update or delete on public.bookings
  for each row execute function private.catat_audit();
create trigger audit_payments after insert or update or delete on public.payments
  for each row execute function private.catat_audit();
create trigger audit_refunds after insert or update or delete on public.refunds
  for each row execute function private.catat_audit();
create trigger audit_payouts after insert or update or delete on public.payouts
  for each row execute function private.catat_audit();
create trigger audit_customers after insert or update or delete on public.customers
  for each row execute function private.catat_audit();
create trigger audit_profiles after insert or update or delete on public.profiles
  for each row execute function private.catat_audit();
create trigger audit_settings after insert or update or delete on public.settings
  for each row execute function private.catat_audit();

-- Log dari server untuk aksi yang tidak mengubah tabel (lihat/ekspor data pribadi).
create function public.admin_catat_log(p_aksi text, p_objek text, p_objek_id text, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'TIDAK_BERHAK' using detail = 'Hanya admin.';
  end if;
  if p_aksi not in ('lihat_data_pribadi', 'ekspor_data_pribadi', 'ekspor') then
    raise exception 'AKSI_TIDAK_DIKENAL' using detail = p_aksi;
  end if;
  perform private.tulis_log(p_aksi, left(p_objek, 60), left(p_objek_id, 120), null, p_data);
end;
$$;

revoke all on function private.tulis_log(text, text, text, jsonb, jsonb, uuid) from public, anon, authenticated;
grant execute on function private.tulis_log(text, text, text, jsonb, jsonb, uuid) to service_role;
revoke all on function private.catat_audit() from public, anon, authenticated;
revoke all on function public.admin_catat_log(text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.admin_catat_log(text, text, text, jsonb) to authenticated, service_role;
