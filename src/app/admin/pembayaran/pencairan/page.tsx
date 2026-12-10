import { buatPencairanAction, ubahPencairanAction } from '@/app/admin/actions';
import { TombolAksi } from '@/components/admin/aksi';
import { TabPembayaran } from '@/components/admin/tab-pembayaran';
import { Topbar } from '@/components/admin/topbar';
import { Badge, GagalMuat, Konten, Panel, Tabel, Td, Th } from '@/components/admin/visual';
import { Button } from '@/components/ui/button';
import { ambilPencairan } from '@/lib/admin/data';
import { ambilTeks, muat, wajibAdminPenuh, type ParamHalaman } from '@/lib/admin/halaman';
import { bacaBulan, daftarBulan, formatWaktu, labelBulan, rentangBulan } from '@/lib/admin/rentang';
import { formatRupiah } from '@/lib/format';
import { getWibTodayString } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

const LABEL_SKEMA: Record<string, string> = {
  komisi: 'Komisi',
  langganan: 'Langganan',
  gratis: 'Gratis',
};

/** Pencairan dana ke venue per bulan (PRD-ADMIN AD-36). Angka dihitung di database. */
export default async function PencairanPage({
  searchParams,
}: {
  searchParams: Promise<ParamHalaman>;
}) {
  await wajibAdminPenuh();
  const sp = await searchParams;
  const hariIni = getWibTodayString();
  const bulan = bacaBulan(ambilTeks(sp, 'bulan'), hariIni);
  const { dari, sampai } = rentangBulan(bulan);
  const selesai = sampai < hariIni;
  const hasil = await muat(ambilPencairan(dari, sampai));

  const total = hasil.ok
    ? hasil.data.reduce(
        (n, b) => ({
          diterima: n.diterima + b.diterima,
          komisi: n.komisi + b.komisi,
          dicairkan: n.dicairkan + b.dicairkan,
        }),
        { diterima: 0, komisi: 0, dicairkan: 0 },
      )
    : null;

  return (
    <>
      <Topbar
        judul="Pembayaran & refund"
        keterangan="Pencairan dana ke venue per bulan. Transfer dilakukan manual di luar sistem (simulasi)."
      />
      <Konten>
        <TabPembayaran aktif="pencairan" />
        <form method="get" className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Bulan</span>
            <select
              name="bulan"
              defaultValue={bulan}
              className="rounded-control border-border-strong text-ink min-h-[40px] border bg-white px-3 text-[14px] pointer-coarse:min-h-[44px]"
            >
              {daftarBulan(hariIni, 13).map((b) => (
                <option key={b} value={b}>
                  {labelBulan(b)}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" className="min-h-[40px] pointer-coarse:min-h-[44px]">
            Tampilkan
          </Button>
        </form>

        {!hasil.ok ? (
          <GagalMuat pesan={hasil.pesan} />
        ) : (
          <>
            {total ? (
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ['Diterima LP Tennis', total.diterima],
                  ['Komisi', total.komisi],
                  ['Untuk dicairkan', total.dicairkan],
                ].map(([label, n]) => (
                  <div key={label} className="border-border rounded-[14px] border bg-white p-4">
                    <p className="text-muted text-[13px] font-semibold">{label}</p>
                    <p className="font-display text-ink text-[22px] font-extrabold tabular-nums">
                      {formatRupiah(n as number)}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
            <Panel
              judul={`Pencairan ${labelBulan(bulan)}`}
              keterangan="Diterima = pembayaran online non-tunai. Dicairkan = diterima − refund selesai − komisi. Tunai di venue hanya informasi (diterima langsung oleh pengelola)."
            >
              {!selesai ? (
                <p
                  role="status"
                  className="rounded-control mb-3 border border-amber-300 bg-amber-100 px-3 py-2 text-[13px] text-amber-900"
                >
                  Bulan ini belum berakhir. Angka masih bisa bertambah; pencairan dibuat setelah
                  bulan selesai.
                </p>
              ) : null}
              {hasil.data.length ? (
                <Tabel minLebar={1040}>
                  <thead>
                    <tr>
                      <Th>Venue</Th>
                      <Th angka>Diterima</Th>
                      <Th angka>Refund</Th>
                      <Th angka>Komisi</Th>
                      <Th angka>Dicairkan</Th>
                      <Th angka>Tunai di venue</Th>
                      <Th>Status</Th>
                      <Th>Aksi</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {hasil.data.map((v) => {
                      const po = v.pencairan;
                      const beda = po && po.status === 'menunggu' && po.jumlah !== v.dicairkan;
                      return (
                        <tr key={v.venue_id} className="border-border border-t align-top">
                          <Td>
                            <span className="font-semibold">{v.nama}</span>
                            <span className="text-muted block text-[12px]">
                              {LABEL_SKEMA[v.skema_biaya] ?? v.skema_biaya}
                              {v.skema_biaya === 'komisi'
                                ? ` ${String(v.komisi_persen).replace('.', ',')}%`
                                : ''}{' '}
                              · {v.jumlah_pembayaran} pembayaran
                            </span>
                          </Td>
                          <Td angka>{formatRupiah(v.diterima)}</Td>
                          <Td angka>{v.refund ? `−${formatRupiah(v.refund)}` : '–'}</Td>
                          <Td angka>{v.komisi ? `−${formatRupiah(v.komisi)}` : '–'}</Td>
                          <Td angka>
                            <strong>{formatRupiah(v.dicairkan)}</strong>
                          </Td>
                          <Td angka className="text-muted">
                            {v.tunai_di_venue ? formatRupiah(v.tunai_di_venue) : '–'}
                          </Td>
                          <Td>
                            {po ? (
                              <>
                                <Badge status={po.status} />
                                <span className="text-muted block text-[12px]">
                                  {formatRupiah(po.jumlah)}
                                  {po.dicairkan_pada ? ` · ${formatWaktu(po.dicairkan_pada)}` : ''}
                                </span>
                                {beda ? (
                                  <span className="text-[12px] font-semibold text-amber-800">
                                    Angka berubah, hitung ulang
                                  </span>
                                ) : null}
                              </>
                            ) : (
                              <span className="text-muted text-[13px]">Belum dibuat</span>
                            )}
                          </Td>
                          <Td>
                            <div className="flex flex-wrap gap-1.5">
                              {selesai && (!po || po.status === 'menunggu') ? (
                                <TombolAksi
                                  aksi={buatPencairanAction.bind(null, v.venue_id, dari, sampai)}
                                  sukses={po ? 'Pencairan dihitung ulang.' : 'Pencairan dibuat.'}
                                >
                                  {po ? 'Hitung ulang' : 'Buat pencairan'}
                                </TombolAksi>
                              ) : null}
                              {po && po.status === 'menunggu' ? (
                                <TombolAksi
                                  aksi={ubahPencairanAction.bind(null, po.id, 'diproses')}
                                  sukses="Pencairan diproses."
                                >
                                  Diproses
                                </TombolAksi>
                              ) : null}
                              {po && po.status !== 'dicairkan' ? (
                                <TombolAksi
                                  aksi={ubahPencairanAction.bind(null, po.id, 'dicairkan')}
                                  sukses="Pencairan ditandai sudah ditransfer."
                                  variant="primary"
                                >
                                  Sudah ditransfer
                                </TombolAksi>
                              ) : null}
                            </div>
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Tabel>
              ) : (
                <p className="text-muted py-8 text-center text-[14px]">
                  Belum ada pembayaran di {labelBulan(bulan)}.
                </p>
              )}
            </Panel>
          </>
        )}
      </Konten>
    </>
  );
}
