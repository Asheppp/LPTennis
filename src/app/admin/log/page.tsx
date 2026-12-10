import Link from 'next/link';
import { Topbar } from '@/components/admin/topbar';
import { GagalMuat, Konten, Paginasi, Panel } from '@/components/admin/visual';
import { Button } from '@/components/ui/button';
import { ambilLog, type BarisLog } from '@/lib/admin/data';
import { ambilTeks, bacaNomorHalaman, muat, type ParamHalaman, wajibAdminPenuh } from '@/lib/admin/halaman';
import { formatAngka, formatWaktu } from '@/lib/admin/rentang';

export const dynamic = 'force-dynamic';

const PER_HAL = 50;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

const OBJEK: Record<string, string> = {
  venues: 'Venue',
  venue_contacts: 'Kontak venue',
  venue_members: 'Pengelola venue',
  venue_applications: 'Pengajuan venue',
  bookings: 'Booking',
  payments: 'Pembayaran',
  refunds: 'Refund',
  payouts: 'Pencairan',
  customers: 'Pemesan',
  profiles: 'Akun',
  settings: 'Pengaturan',
  ekspor: 'Ekspor CSV',
};
const AKSI: Record<string, string> = {
  insert: 'Menambah',
  update: 'Mengubah',
  delete: 'Menghapus',
  lihat_data_pribadi: 'Melihat data pribadi',
  ekspor_data_pribadi: 'Mengekspor data pribadi',
  ekspor: 'Mengekspor',
  hapus_data_pribadi: 'Menghapus data pribadi',
};

function nilaiRingkas(v: unknown): string {
  if (v === null || v === undefined) return '–';
  if (typeof v === 'string') return v.length > 80 ? `${v.slice(0, 80)}…` : v;
  const s = JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 80)}…` : s;
}

/** Sebelum → sesudah per kolom (trigger hanya menyimpan kolom yang berubah). */
function Perubahan({ log }: { log: BarisLog }) {
  const kunci = [...new Set([...Object.keys(log.sebelum ?? {}), ...Object.keys(log.sesudah ?? {})])].slice(0, 12);
  if (!kunci.length) return <span className="text-muted">–</span>;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[12px]">
      {kunci.map((k) => (
        <div key={k} className="contents">
          <dt className="text-muted font-mono">{k}</dt>
          <dd className="text-ink min-w-0 break-words">
            {log.aksi === 'update' ? (
              <>
                <span className="text-muted line-through">{nilaiRingkas(log.sebelum?.[k])}</span>
                {' → '}
                <span>{nilaiRingkas(log.sesudah?.[k])}</span>
              </>
            ) : (
              nilaiRingkas((log.sesudah ?? log.sebelum)?.[k])
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default async function LogAdminPage({ searchParams }: { searchParams: Promise<ParamHalaman> }) {
  await wajibAdminPenuh();
  const sp = await searchParams;
  const objekMentah = ambilTeks(sp, 'objek') ?? '';
  const objek = objekMentah in OBJEK ? objekMentah : '';
  const aksiMentah = ambilTeks(sp, 'aksi') ?? '';
  const aksi = aksiMentah in AKSI ? aksiMentah : '';
  const dari = TANGGAL.test(ambilTeks(sp, 'dari') ?? '') ? ambilTeks(sp, 'dari')! : '';
  const sampai = TANGGAL.test(ambilTeks(sp, 'sampai') ?? '') ? ambilTeks(sp, 'sampai')! : '';
  const hal = bacaNomorHalaman(sp);
  const hasil = await muat(
    ambilLog({ objek, aksi, dari, sampai, batas: PER_HAL, offset: (hal - 1) * PER_HAL }),
  );

  const param = new URLSearchParams();
  if (objek) param.set('objek', objek);
  if (aksi) param.set('aksi', aksi);
  if (dari) param.set('dari', dari);
  if (sampai) param.set('sampai', sampai);
  const kontrol =
    'rounded-control border-border-strong text-ink min-h-[40px] border bg-white px-3 text-[14px] pointer-coarse:min-h-[44px]';

  return (
    <>
      <Topbar
        judul="Log aktivitas"
        keterangan="Perubahan data oleh admin dan mitra, serta setiap kali data pribadi dibuka atau diekspor."
      />
      <Konten>
        <form method="get" className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Objek</span>
            <select name="objek" defaultValue={objek} className={kontrol}>
              <option value="">Semua objek</option>
              {Object.entries(OBJEK).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Aksi</span>
            <select name="aksi" defaultValue={aksi} className={kontrol}>
              <option value="">Semua aksi</option>
              {Object.entries(AKSI).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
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
            <Link href="/admin/log" className="text-[14px] font-semibold text-blue-600 hover:underline">
              Reset
            </Link>
          ) : null}
        </form>

        {!hasil.ok ? (
          <GagalMuat pesan={hasil.pesan} />
        ) : (
          <Panel judul={`${formatAngka(hasil.data.total)} catatan`}>
            {hasil.data.baris.length ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] border-collapse text-[14px]">
                    <thead>
                      <tr className="text-muted bg-[#F7F9FC] text-left text-[12px] font-semibold uppercase">
                        <th scope="col" className="px-3 py-2">Waktu</th>
                        <th scope="col" className="px-3 py-2">Pengguna</th>
                        <th scope="col" className="px-3 py-2">Aksi</th>
                        <th scope="col" className="px-3 py-2">Perubahan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hasil.data.baris.map((l) => (
                        <tr key={l.id} className="border-border border-t align-top">
                          <td className="text-muted px-3 py-2 text-[13px] whitespace-nowrap tabular-nums">
                            {formatWaktu(l.waktu)}
                          </td>
                          <td className="px-3 py-2">{l.pengguna}</td>
                          <td className="px-3 py-2">
                            <span className="font-semibold">{AKSI[l.aksi] ?? l.aksi}</span>{' '}
                            {OBJEK[l.objek] ?? l.objek}
                            {l.objek_id ? (
                              <span className="text-muted block font-mono text-[12px] break-all">{l.objek_id}</span>
                            ) : null}
                          </td>
                          <td className="max-w-[520px] px-3 py-2">
                            <Perubahan log={l} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Paginasi
                  total={hasil.data.total}
                  hal={hal}
                  perHal={PER_HAL}
                  href={(n) => {
                    const p = new URLSearchParams(param);
                    if (n > 1) p.set('hal', String(n));
                    const q = p.toString();
                    return `/admin/log${q ? `?${q}` : ''}`;
                  }}
                />
              </>
            ) : (
              <p className="text-muted py-8 text-center text-[14px]">Belum ada catatan yang cocok.</p>
            )}
          </Panel>
        )}
      </Konten>
    </>
  );
}
