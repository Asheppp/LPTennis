import Link from 'next/link';
import { Topbar } from '@/components/admin/topbar';
import { Badge, GagalMuat, Konten, Paginasi, Panel, Tabel, Td, Th } from '@/components/admin/visual';
import { tanggalJam } from '@/lib/jadwal';
import { Button } from '@/components/ui/button';
import { ambilDaftarBooking, ambilDaftarVenueRingkas } from '@/lib/admin/data';
import { ambilTeks, bacaNomorHalaman, muat, type ParamHalaman, wajibAdminPenuh } from '@/lib/admin/halaman';
import { formatAngka, formatWaktu } from '@/lib/admin/rentang';
import { formatRupiah } from '@/lib/format';

export const dynamic = 'force-dynamic';

const PER_HAL = 25;
const STATUS = [
  { nilai: '', label: 'Semua status' },
  { nilai: 'menunggu_konfirmasi', label: 'Menunggu konfirmasi' },
  { nilai: 'menunggu_bayar', label: 'Menunggu bayar' },
  { nilai: 'lunas', label: 'Lunas' },
  { nilai: 'selesai', label: 'Selesai' },
  { nilai: 'ditolak', label: 'Ditolak' },
  { nilai: 'batal', label: 'Batal' },
  { nilai: 'hangus', label: 'Hangus' },
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

const LABEL_SUMBER: Record<string, string> = { online: 'Online', walk_in: 'Walk-in' };

export default async function BookingAdminPage({ searchParams }: { searchParams: Promise<ParamHalaman> }) {
  await wajibAdminPenuh();
  const sp = await searchParams;
  const cari = (ambilTeks(sp, 'cari') ?? '').slice(0, 60);
  const statusMentah = ambilTeks(sp, 'status') ?? '';
  const status = STATUS.some((s) => s.nilai === statusMentah) ? statusMentah : '';
  const venueMentah = ambilTeks(sp, 'venue') ?? '';
  const venue = UUID.test(venueMentah) ? venueMentah : '';
  const dari = TANGGAL.test(ambilTeks(sp, 'dari') ?? '') ? ambilTeks(sp, 'dari')! : '';
  const sampai = TANGGAL.test(ambilTeks(sp, 'sampai') ?? '') ? ambilTeks(sp, 'sampai')! : '';
  const menurut = ambilTeks(sp, 'menurut') === 'dibuat' ? 'dibuat' : 'main';
  const hal = bacaNomorHalaman(sp);

  const [daftarVenue, hasil] = await Promise.all([
    ambilDaftarVenueRingkas().catch(() => []),
    muat(
      ambilDaftarBooking({
        cari,
        status: status ? [status] : [],
        venue: venue || null,
        dari: dari || null,
        sampai: sampai || null,
        tanggalDibuat: menurut === 'dibuat',
        batas: PER_HAL,
        offset: (hal - 1) * PER_HAL,
      }),
    ),
  ]);

  const param = new URLSearchParams();
  if (cari) param.set('cari', cari);
  if (status) param.set('status', status);
  if (venue) param.set('venue', venue);
  if (dari) param.set('dari', dari);
  if (sampai) param.set('sampai', sampai);
  if (menurut === 'dibuat') param.set('menurut', 'dibuat');
  const href = (n: number) => {
    const p = new URLSearchParams(param);
    if (n > 1) p.set('hal', String(n));
    const q = p.toString();
    return `/admin/booking${q ? `?${q}` : ''}`;
  };
  const kontrol =
    'rounded-control border-border-strong text-ink min-h-[40px] border bg-white px-3 text-[14px] pointer-coarse:min-h-[44px]';

  return (
    <>
      <Topbar
        judul="Booking"
        keterangan="Semua booking online dan walk-in di semua venue."
        ekspor="booking"
      />
      <Konten>
        <form method="get" className="flex flex-wrap items-end gap-2" role="search">
          <label className="flex min-w-[200px] flex-1 flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Kode, nama, atau 4 digit akhir WA</span>
            <input name="cari" defaultValue={cari} className={kontrol} placeholder="mis. LP-8K2Q" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Status</span>
            <select name="status" defaultValue={status} className={kontrol}>
              {STATUS.map((s) => (
                <option key={s.nilai} value={s.nilai}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Venue</span>
            <select name="venue" defaultValue={venue} className={kontrol}>
              <option value="">Semua venue</option>
              {daftarVenue.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nama}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Tanggal</span>
            <select name="menurut" defaultValue={menurut} className={kontrol}>
              <option value="main">Tanggal main</option>
              <option value="dibuat">Tanggal dibuat</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Dari</span>
            <input type="date" name="dari" defaultValue={dari} className={kontrol} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Sampai</span>
            <input type="date" name="sampai" defaultValue={sampai} className={kontrol} />
          </label>
          <Button type="submit" className="min-h-[40px] pointer-coarse:min-h-[44px]">
            Terapkan
          </Button>
          {param.toString() ? (
            <Link href="/admin/booking" className="text-[14px] font-semibold text-blue-600 hover:underline">
              Reset
            </Link>
          ) : null}
        </form>

        {!hasil.ok ? (
          <GagalMuat pesan={hasil.pesan} />
        ) : (
          <Panel judul={`${formatAngka(hasil.data.total)} booking`}>
            {hasil.data.baris.length ? (
              <>
                <Tabel minLebar={1000}>
                  <thead>
                    <tr>
                      <Th>Kode</Th>
                      <Th>Pemesan</Th>
                      <Th>Venue</Th>
                      <Th>Jadwal</Th>
                      <Th>Status</Th>
                      <Th angka>Total</Th>
                      <Th>Dibuat</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {hasil.data.baris.map((b) => (
                      <tr key={b.kode} className="border-border hover:bg-bg/60 border-t">
                        <Td>
                          <Link href={`/admin/booking/${b.kode}`} className="font-mono font-semibold text-blue-600 hover:underline">
                            {b.kode}
                          </Link>
                          <span className="text-muted block text-[12px]">{LABEL_SUMBER[b.sumber] ?? b.sumber}</span>
                        </Td>
                        <Td>
                          {b.customer_id ? (
                            <Link href={`/admin/pemesan/${b.customer_id}`} className="hover:underline">
                              {b.pemesan ?? 'Pemesan'}
                            </Link>
                          ) : (
                            (b.pemesan ?? '–')
                          )}
                          {b.wa_samaran ? <span className="text-muted block text-[12px] tabular-nums">{b.wa_samaran}</span> : null}
                        </Td>
                        <Td>
                          {b.venue}
                          <span className="text-muted block text-[12px]">{b.lapangan}</span>
                        </Td>
                        <Td>{tanggalJam(b.tanggal, b.jam_mulai, b.durasi_jam)}</Td>
                        <Td>
                          <Badge status={b.status} />
                          {b.check_in_pada ? <span className="text-muted block text-[12px]">Sudah check-in</span> : null}
                        </Td>
                        <Td angka>{formatRupiah(b.total)}</Td>
                        <Td className="text-muted text-[13px]">{formatWaktu(b.dibuat_pada)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Tabel>
                <Paginasi total={hasil.data.total} hal={hal} perHal={PER_HAL} href={href} />
              </>
            ) : (
              <p className="text-muted py-8 text-center text-[14px]">Tidak ada booking yang cocok dengan filter.</p>
            )}
          </Panel>
        )}
      </Konten>
    </>
  );
}
