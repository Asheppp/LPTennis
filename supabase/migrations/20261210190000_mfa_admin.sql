-- =============================================================================
-- Tahap 7: autentikasi dua langkah (TOTP) wajib untuk peran admin (PRD-ADMIN §2).
-- Hak admin hanya berlaku bila sesi sudah naik ke AAL2 (klaim `aal` di JWT). Admin yang baru
-- memasukkan kata sandi (AAL1) diperlakukan seperti pengguna biasa di RLS dan RPC, sehingga
-- kata sandi yang bocor saja tidak cukup untuk memakai REST API sebagai admin.
-- Pemantau (hanya baca, data disamarkan) tidak diwajibkan TOTP.
-- =============================================================================

create or replace function private.aal_sesi()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1')
$$;
revoke all on function private.aal_sesi() from public, anon;
grant execute on function private.aal_sesi() to authenticated, service_role;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.peran_saya() = 'admin' and private.aal_sesi() = 'aal2', false)
$$;

create or replace function private.is_staf_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.peran_saya() = 'pemantau', false) or private.is_admin()
$$;

-- Pesan khusus bila admin belum verifikasi dua langkah, supaya aplikasi bisa mengarahkannya.
create or replace function private.wajib_staf_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.peran_saya() = 'admin' and private.aal_sesi() <> 'aal2' then
    raise exception 'BUTUH_2FA' using detail = 'Masukkan kode verifikasi dua langkah dulu.';
  end if;
  if not private.is_staf_admin() then
    raise exception 'TIDAK_BERHAK' using detail = 'Halaman ini hanya untuk admin LP Tennis.';
  end if;
end;
$$;

create or replace function private.wajib_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.peran_saya() = 'admin' and private.aal_sesi() <> 'aal2' then
    raise exception 'BUTUH_2FA' using detail = 'Masukkan kode verifikasi dua langkah dulu.';
  end if;
  if not private.is_admin() then
    raise exception 'TIDAK_BERHAK' using detail = 'Aksi ini hanya untuk admin LP Tennis.';
  end if;
end;
$$;

-- Pemantau boleh mengekspor rekap (tanpa data pribadi); ekspornya tetap tercatat di log.
create or replace function public.admin_catat_log(p_aksi text, p_objek text, p_objek_id text, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_aksi not in ('lihat_data_pribadi', 'ekspor_data_pribadi', 'ekspor') then
    raise exception 'AKSI_TIDAK_DIKENAL' using detail = p_aksi;
  end if;
  if p_aksi = 'ekspor' then
    perform private.wajib_staf_admin();
  else
    perform private.wajib_admin();
  end if;
  perform private.tulis_log(p_aksi, left(p_objek, 60), left(p_objek_id, 120), null, p_data);
end;
$$;
