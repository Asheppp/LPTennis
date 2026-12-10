import Link from 'next/link';
import { lihatKontakAction } from '@/app/admin/actions';
import { KontakSamaran } from '@/components/admin/aksi';
import { Topbar } from '@/components/admin/topbar';
import { GagalMuat, Konten, Paginasi, Panel, Tabel, Td, Th } from '@/components/admin/visual';
import { Button } from '@/components/ui/button';
import { ambilDaftarPemesan, ambilDaftarVenueRingkas } from '@/lib/admin/data';
import { ambilTeks, bacaNomorHalaman, muat, type ParamHalaman, wajibAdminPenuh } from '@/lib/admin/halaman';
import { formatAngka, formatTanggalPendek } from '@/lib/admin/rentang';
import { formatRupiah } from '@/lib/format';

export const dynamic = 'force-dynamic';

const PER_HAL = 25;
const URUTAN = [
  { nilai: 'terakhir', label: 'Booking terakhir' },
  { nilai: 'belanja', label: 'Total belanja' },
  { nilai: 'booking', label: 'Jumlah booking' },
  { nilai: 'nama', label: 'Nama (A–Z)' },
];
const UUID = /^[0-9a-f-]{36}$/i;

export default async function DaftarPemesanPage({
  searchParams,
}: {
  searchParams: Promise<ParamHalaman>;
}) {
  await wajibAdminPenuh();
  const sp = await searchParams;
  const cari = (ambilTeks(sp, 'cari') ?? '').slice(0, 100);
  const urutMentah = ambilTeks(sp, 'urut') ?? 'terakhir';
  const urut = URUTAN.some((u) => u.nilai === urutMentah) ? urutMentah : 'terakhir';
  const venueMentah = ambilTeks(sp, 'venue') ?? '';
  const venue = UUID.test(venueMentah) ? venueMentah : '';
  const hal = bacaNomorHalaman(sp);

  const [daftarVenue, hasil] = await Promise.all([
    ambilDaftarVenueRingkas().catch(() => []),
    muat(
      ambilDaftarPemesan({ cari, venue: venue || null, urut, batas: PER_HAL, offset: (hal - 1) * PER_HAL }),
    ),
  ]);

  const href = (n: number) => {
    const p = new URLSearchParams();
    if (cari) p.set('cari', cari);
    if (urut !== 'terakhir') p.set('urut', urut);
    if (venue) p.set('venue', venue);
    if (n > 1) p.set('hal', String(n));
    const q = p.toString();
    return `/admin/pemesan/daftar${q ? `?${q}` : ''}`;
  };

  const kelasKontrol =
    'rounded-control border-border-strong text-ink min-h-[40px] border bg-white px-3 text-[14px] pointer-coarse:min-h-[44px]';

  return (
    <>
      <Topbar
        judul="Daftar pemesan"
        keterangan="WhatsApp dan email disamarkan. Membuka data lengkap tercatat di log aktivitas."
        ekspor="pemesan"
        aksi={
          <>
            <Link href="/admin/pemesan" className="text-[14px] font-semibold text-blue-600 hover:underline">
              ‹ Rekap pemesan
            </Link>
            <a
              href={`/admin/ekspor?${new URLSearchParams({ jenis: 'pemesan', pribadi: '1', cari, urut, ...(venue ? { venue } : {}) }).toString()}`}
              className="text-[14px] font-semibold text-blue-600 hover:underline"
              title="Berisi WhatsApp dan email lengkap; tercatat di log aktivitas"
            >
              Ekspor dengan kontak lengkap
            </a>
          </>
        }
      />
      <Konten>
        <form method="get" className="flex flex-wrap items-end gap-2" role="search">
          <label className="flex min-w-[220px] flex-1 flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Cari nama atau 4 digit akhir WA</span>
            <input name="cari" defaultValue={cari} className={kelasKontrol} placeholder="mis. Budi atau 1234" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Venue</span>
            <select name="venue" defaultValue={venue} className={kelasKontrol}>
              <option value="">Semua venue</option>
              {daftarVenue.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nama}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Urutkan</span>
            <select name="urut" defaultValue={urut} className={kelasKontrol}>
              {URUTAN.map((u) => (
                <option key={u.nilai} value={u.nilai}>
                  {u.label}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" className="min-h-[40px] pointer-coarse:min-h-[44px]">
            Terapkan
          </Button>
        </form>

        {!hasil.ok ? (
          <GagalMuat pesan={hasil.pesan} />
        ) : (
          <Panel judul={`${formatAngka(hasil.data.total)} pemesan`} keterangan="Pemesan dari booking online dan walk-in">
            {hasil.data.baris.length ? (
              <>
                <Tabel minLebar={900}>
                  <thead>
                    <tr>
                      <Th>Nama</Th>
                      <Th>Kontak</Th>
                      <Th angka>Booking lunas</Th>
                      <Th angka>Total belanja</Th>
                      <Th>Pertama</Th>
                      <Th>Terakhir</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {hasil.data.baris.map((p) => (
                      <tr key={p.id} className="border-border hover:bg-bg/60 border-t">
                        <Td>
                          <Link href={`/admin/pemesan/${p.id}`} className="font-semibold text-blue-600 hover:underline">
                            {p.dihapus ? 'Data dihapus' : p.nama}
                          </Link>
                          {p.punya_akun ? <span className="text-muted block text-[12px]">Punya akun</span> : null}
                        </Td>
                        <Td>
                          {p.dihapus ? (
                            <span className="text-muted">–</span>
                          ) : (
                            <KontakSamaran
                              wa={p.wa_samaran}
                              email={p.email_samaran}
                              lihat={lihatKontakAction.bind(null, p.id)}
                            />
                          )}
                        </Td>
                        <Td angka>
                          {formatAngka(p.booking_lunas)}
                          <span className="text-muted"> / {formatAngka(p.booking_total)}</span>
                        </Td>
                        <Td angka>{formatRupiah(p.total_belanja)}</Td>
                        <Td>{p.booking_pertama ? formatTanggalPendek(p.booking_pertama) : '–'}</Td>
                        <Td>{p.booking_terakhir ? formatTanggalPendek(p.booking_terakhir) : '–'}</Td>
                      </tr>
                    ))}
                  </tbody>
                </Tabel>
                <Paginasi total={hasil.data.total} hal={hal} perHal={PER_HAL} href={href} />
              </>
            ) : (
              <p className="text-muted py-8 text-center text-[14px]">
                {cari || venue ? 'Tidak ada pemesan yang cocok. Ubah pencarian atau filter.' : 'Belum ada pemesan.'}
              </p>
            )}
          </Panel>
        )}
      </Konten>
    </>
  );
}
