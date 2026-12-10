-- Perbaiki pemain_booking_saya: baca jam_mulai dan durasi_jam dari bookings (bukan booking_slots,
-- karena slot dihapus saat batal/ditolak/hangus) dan hitung status efektif hangus bila batas lewat.

create or replace function public.pemain_booking_saya()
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
    select jsonb_agg(baris order by (baris ->> 'tanggal') desc, (baris ->> 'jam_mulai')::integer desc, (baris ->> 'dibuat_pada') desc)
    from (
      select jsonb_build_object(
        'kode', b.kode,
        'akses_token', b.akses_token,
        'status', case
          when b.status in ('menunggu_konfirmasi', 'menunggu_bayar') and b.ditahan_sampai < now() then 'hangus'
          else b.status
        end,
        'tanggal', b.tanggal,
        'jam_mulai', b.jam_mulai,
        'durasi', b.durasi_jam,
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
      order by b.tanggal desc, b.jam_mulai desc, b.dibuat_pada desc
      limit 200
    ) t
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.pemain_booking_saya() from public, anon;
grant execute on function public.pemain_booking_saya() to authenticated, service_role;
