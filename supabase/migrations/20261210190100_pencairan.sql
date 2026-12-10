-- =============================================================================
-- Tahap 7: pencairan dana ke venue (PRD-ADMIN AD-36).
-- Di alur booking WhatsApp, pemain mentransfer ke rekening LP Tennis (instruksi bayar global),
-- kecuali "bayar tunai di venue" yang diterima langsung oleh pengelola. Karena itu dana yang
-- dicairkan per venue per periode:
--   diterima   = pembayaran booking online non-tunai, menurut waktu bayar (WIB)
--   refund     = refund berstatus selesai di periode itu (menurut selesai_pada) untuk venue itu
--   komisi     = komisi_persen × diterima, hanya untuk venue dengan skema 'komisi'
--   dicairkan  = diterima − refund − komisi (tidak kurang dari 0)
-- Pembayaran tunai (walk-in dan bayar di venue) ditampilkan sebagai informasi saja.
-- Angka dihitung di database; admin hanya memilih periode dan mengubah status.
-- =============================================================================

create or replace function private.hitung_pencairan(p_dari date, p_sampai date)
returns table (
  venue_id uuid,
  nama text,
  skema_biaya text,
  komisi_persen numeric,
  diterima bigint,
  refund bigint,
  komisi bigint,
  dicairkan bigint,
  tunai_di_venue bigint,
  jumlah_pembayaran integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with batas as (
    select (p_dari::timestamp at time zone 'Asia/Jakarta') as awal,
           ((p_sampai + 1)::timestamp at time zone 'Asia/Jakarta') as akhir
  ),
  bayar as (
    select b.venue_id,
           sum(pa.jumlah) filter (where pa.metode <> 'tunai' and b.sumber = 'online') as diterima,
           sum(pa.jumlah) filter (where pa.metode = 'tunai') as tunai,
           count(*) filter (where pa.metode <> 'tunai' and b.sumber = 'online') as jumlah
      from public.payments pa
      join public.bookings b on b.id = pa.booking_id
      cross join batas
     where pa.dibayar_pada >= batas.awal and pa.dibayar_pada < batas.akhir
     group by b.venue_id
  ),
  kembali as (
    select b.venue_id, sum(r.jumlah) as refund
      from public.refunds r
      join public.bookings b on b.id = r.booking_id
      cross join batas
     where r.status = 'selesai'
       and b.sumber = 'online'
       and r.selesai_pada >= batas.awal and r.selesai_pada < batas.akhir
     group by b.venue_id
  ),
  dasar as (
    select v.id, v.nama, v.skema_biaya, v.komisi_persen,
           coalesce(by_.diterima, 0)::bigint as diterima,
           coalesce(k.refund, 0)::bigint as refund,
           coalesce(by_.tunai, 0)::bigint as tunai,
           coalesce(by_.jumlah, 0)::integer as jumlah
      from public.venues v
      left join bayar by_ on by_.venue_id = v.id
      left join kembali k on k.venue_id = v.id
     where by_.venue_id is not null or k.venue_id is not null
  )
  select d.id, d.nama, d.skema_biaya, d.komisi_persen, d.diterima, d.refund,
         case when d.skema_biaya = 'komisi'
              then round(d.diterima * d.komisi_persen / 100)::bigint else 0 end,
         greatest(0, d.diterima - d.refund
                     - case when d.skema_biaya = 'komisi'
                            then round(d.diterima * d.komisi_persen / 100)::bigint else 0 end)::bigint,
         d.tunai, d.jumlah
    from dasar d
   order by d.nama;
$$;
revoke all on function private.hitung_pencairan(date, date) from public, anon, authenticated;

-- Rekap pencairan per venue untuk satu periode, beserta catatan pencairan yang sudah dibuat.
create or replace function public.admin_pencairan(p_dari date, p_sampai date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.wajib_admin();
  perform private.cek_rentang(p_dari, p_sampai);
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'venue_id', h.venue_id,
             'nama', h.nama,
             'skema_biaya', h.skema_biaya,
             'komisi_persen', h.komisi_persen,
             'diterima', h.diterima,
             'refund', h.refund,
             'komisi', h.komisi,
             'dicairkan', h.dicairkan,
             'tunai_di_venue', h.tunai_di_venue,
             'jumlah_pembayaran', h.jumlah_pembayaran,
             'pencairan', (
               select jsonb_build_object('id', po.id, 'jumlah', po.jumlah, 'status', po.status,
                                         'dibuat_pada', po.dibuat_pada,
                                         'dicairkan_pada', po.dicairkan_pada)
                 from public.payouts po
                where po.venue_id = h.venue_id and po.periode_mulai = p_dari
             )
           ) order by h.nama), '[]'::jsonb)
      from private.hitung_pencairan(p_dari, p_sampai) h
  );
end;
$$;

-- Buat (atau hitung ulang selama masih menunggu) catatan pencairan satu venue.
create or replace function public.admin_buat_pencairan(p_venue uuid, p_dari date, p_sampai date)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jumlah bigint;
  v_id uuid;
  v_status text;
begin
  perform private.wajib_admin();
  perform private.cek_rentang(p_dari, p_sampai);
  if p_sampai >= (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'PERIODE_BELUM_SELESAI' using detail = 'Pencairan hanya untuk periode yang sudah berakhir.';
  end if;
  select h.dicairkan into v_jumlah
    from private.hitung_pencairan(p_dari, p_sampai) h
   where h.venue_id = p_venue;
  if v_jumlah is null then
    raise exception 'TIDAK_ADA_DANA' using detail = 'Venue ini tidak punya pembayaran di periode tersebut.';
  end if;

  select po.id, po.status into v_id, v_status
    from public.payouts po
   where po.venue_id = p_venue and po.periode_mulai = p_dari;
  if v_id is not null then
    if v_status <> 'menunggu' then
      raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Pencairan ini sudah diproses.';
    end if;
    update public.payouts set jumlah = v_jumlah, periode_selesai = p_sampai where id = v_id;
    return v_id;
  end if;

  insert into public.payouts (venue_id, periode_mulai, periode_selesai, jumlah)
  values (p_venue, p_dari, p_sampai, v_jumlah)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.admin_ubah_pencairan(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  perform private.wajib_admin();
  select status into v_status from public.payouts where id = p_id for update;
  if v_status is null then
    raise exception 'PENCAIRAN_TIDAK_DITEMUKAN' using detail = 'Pencairan tidak ditemukan.';
  end if;
  if not ((v_status = 'menunggu' and p_status in ('diproses', 'dicairkan'))
          or (v_status = 'diproses' and p_status = 'dicairkan')) then
    raise exception 'STATUS_TIDAK_SESUAI' using detail = 'Urutan status: menunggu → diproses → dicairkan.';
  end if;
  update public.payouts
     set status = p_status,
         dicairkan_pada = case when p_status = 'dicairkan' then now() else dicairkan_pada end
   where id = p_id;
end;
$$;

-- Mitra melihat riwayat pencairan venue sendiri (RLS payouts sudah mengizinkan baca).
create index if not exists payments_dibayar_idx on public.payments (dibayar_pada);
create index if not exists refunds_selesai_idx on public.refunds (selesai_pada) where status = 'selesai';

revoke all on function public.admin_pencairan(date, date) from public, anon;
revoke all on function public.admin_buat_pencairan(uuid, date, date) from public, anon;
revoke all on function public.admin_ubah_pencairan(uuid, text) from public, anon;
grant execute on function public.admin_pencairan(date, date) to authenticated, service_role;
grant execute on function public.admin_buat_pencairan(uuid, date, date) to authenticated, service_role;
grant execute on function public.admin_ubah_pencairan(uuid, text) to authenticated, service_role;
