-- =============================================================================
-- Batas permintaan (rate limit) untuk form booking dan cek pesanan (PRD §6).
-- Disimpan di database supaya berlaku di semua instance server (Vercel). Kunci berupa hash
-- (mis. sha256 dari aksi + IP); alamat IP mentah tidak pernah disimpan.
-- Hanya dipanggil server dengan secret key.
-- =============================================================================

create table private.batas_permintaan (
  kunci text not null,
  jendela_mulai timestamptz not null,
  jumlah integer not null default 0,
  primary key (kunci, jendela_mulai)
);

-- true bila permintaan masih di bawah batas (dan menghitungnya), false bila sudah melewati batas.
create function public.cek_batas_permintaan(p_kunci text, p_batas integer, p_jendela_detik integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  mulai timestamptz :=
    to_timestamp(floor(extract(epoch from now()) / p_jendela_detik) * p_jendela_detik);
  hitung integer;
begin
  if p_kunci is null or length(p_kunci) < 16 or p_batas < 1 or p_jendela_detik < 1 then
    raise exception 'BATAS_TIDAK_VALID';
  end if;
  insert into private.batas_permintaan (kunci, jendela_mulai, jumlah)
  values (p_kunci, mulai, 1)
  on conflict (kunci, jendela_mulai)
  do update set jumlah = private.batas_permintaan.jumlah + 1
  returning jumlah into hitung;
  return hitung <= p_batas;
end;
$$;

revoke all on function public.cek_batas_permintaan(text, integer, integer) from public, anon, authenticated;
grant execute on function public.cek_batas_permintaan(text, integer, integer) to service_role;
grant usage on schema private to service_role;
grant select, insert, update, delete on private.batas_permintaan to service_role;
