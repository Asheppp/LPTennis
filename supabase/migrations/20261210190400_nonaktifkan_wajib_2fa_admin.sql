-- =============================================================================
-- Keputusan pemilik produk: login admin cukup email + kata sandi (tanpa wajib TOTP/2FA).
-- Mengembalikan private.is_admin(), private.wajib_staf_admin(), dan private.wajib_admin()
-- agar sesi login kata sandi (AAL1) langsung berlaku sebagai admin.
-- =============================================================================

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.peran_saya() = 'admin', false)
$$;

create or replace function private.wajib_staf_admin()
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

create or replace function private.wajib_admin()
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
