import { headers } from 'next/headers';
import { SegarkanOtomatis } from '@/components/admin/segarkan';
import { Topbar } from '@/components/admin/topbar';
import { GagalMuat, Konten } from '@/components/admin/visual';
import { TabAntrian } from '@/components/mitra/tab-antrian';
import { ambilAntrianAdmin, ambilDaftarVenueRingkas } from '@/lib/admin/data';
import { ambilTeks, muat, type ParamHalaman, wajibAdminPenuh } from '@/lib/admin/halaman';
import { ambilTeksWa } from '@/lib/mitra/data';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Antrian konfirmasi semua venue (PROMPT-BOOKING-WA bagian 4). Aksi sama dengan Dashboard Mitra. */
export default async function AntrianAdminPage({
  searchParams,
}: {
  searchParams: Promise<ParamHalaman>;
}) {
  await wajibAdminPenuh();
  const sp = await searchParams;
  const venueMentah = ambilTeks(sp, 'venue') ?? '';
  const venue = UUID.test(venueMentah) ? venueMentah : '';
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host') ?? 'localhost:3000'}`;

  const [daftarVenue, hasil] = await Promise.all([
    ambilDaftarVenueRingkas().catch(() => []),
    muat(Promise.all([ambilAntrianAdmin(venue || null), ambilTeksWa()])),
  ]);

  return (
    <>
      <Topbar
        judul="Antrian konfirmasi"
        keterangan="Booking semua venue yang menunggu konfirmasi atau pembayaran. Disegarkan tiap 30 detik."
      />
      <SegarkanOtomatis detik={30} />
      <Konten>
        <form method="get" className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Venue</span>
            <select
              name="venue"
              defaultValue={venue}
              className="rounded-control border-border-strong text-ink min-h-[40px] border bg-white px-3 text-[14px] pointer-coarse:min-h-[44px]"
            >
              <option value="">Semua venue</option>
              {daftarVenue.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nama}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="rounded-control bg-navy-900 min-h-[40px] px-4 text-[14px] font-bold text-white pointer-coarse:min-h-[44px]"
          >
            Tampilkan
          </button>
        </form>
        {!hasil.ok ? (
          <GagalMuat pesan={hasil.pesan} />
        ) : (
          <div className="max-w-[880px]">
            <TabAntrian
              venue={null}
              antrian={hasil.data[0].map((a) => ({
                kode: a.kode,
                pemesanNama: a.pemesan_nama ?? 'Pemesan',
                noWa: a.no_wa ?? '',
                courtNama: a.court_nama,
                tanggal: a.tanggal,
                jamMulai: a.jam_mulai,
                durasiJam: a.durasi_jam,
                total: a.total,
                status: a.status,
                ditahanSampai: a.ditahan_sampai,
                waDibukaPada: a.wa_dibuka_pada,
                dibuatPada: a.dibuat_pada,
                bayarDiTempat: a.bayar_di_tempat,
                venueNama: a.venue_nama,
                venueSlug: a.venue_slug,
              }))}
              teksWa={hasil.data[1]}
              origin={origin}
            />
          </div>
        )}
      </Konten>
    </>
  );
}
