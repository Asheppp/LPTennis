import Link from 'next/link';
import { ubahRefundAction } from '@/app/admin/actions';
import { TombolAksi } from '@/components/admin/aksi';
import { TabPembayaran } from '@/components/admin/tab-pembayaran';
import { Topbar } from '@/components/admin/topbar';
import { Badge, GagalMuat, Konten, Paginasi, Panel, Tabel, Td, Th } from '@/components/admin/visual';
import { ambilPembayaranAdmin, ambilRefund } from '@/lib/admin/data';
import {
  ambilTeks,
  bacaHalaman,
  bacaNomorHalaman,
  muat,
  opsiFilter,
  type ParamHalaman,
  wajibAdminPenuh,
} from '@/lib/admin/halaman';
import { formatAngka, formatWaktu, paramRekap } from '@/lib/admin/rentang';
import { formatRupiah } from '@/lib/format';

export const dynamic = 'force-dynamic';

const PER_HAL = 50;
const LABEL_METODE: Record<string, string> = {
  transfer: 'Transfer bank',
  qris: 'QRIS',
  tunai: 'Tunai',
  ewallet: 'E-wallet',
};
const TAB_REFUND = [
  { nilai: 'aktif', label: 'Perlu diproses', status: ['menunggu', 'diproses'] },
  { nilai: 'selesai', label: 'Selesai', status: ['selesai'] },
  { nilai: 'ditolak', label: 'Ditolak', status: ['ditolak'] },
] as const;

export default async function PembayaranAdminPage({ searchParams }: { searchParams: Promise<ParamHalaman> }) {
  await wajibAdminPenuh();
  const sp = await searchParams;
  const { r, f } = bacaHalaman(sp);
  const hal = bacaNomorHalaman(sp);
  const tabRefund = TAB_REFUND.find((t) => t.nilai === ambilTeks(sp, 'refund')) ?? TAB_REFUND[0];
  // Daftar pembayaran mendukung satu venue (filter venue pertama).
  const venue = f.venue[0] ?? null;

  const [opsi, bayar, refund] = await Promise.all([
    opsiFilter(),
    muat(ambilPembayaranAdmin({ dari: r.dari, sampai: r.sampai, venue, batas: PER_HAL, offset: (hal - 1) * PER_HAL })),
    muat(ambilRefund([...tabRefund.status])),
  ]);

  const dasar = (tambahan: Record<string, string>) => `/admin/pembayaran?${paramRekap(r, f, tambahan).toString()}`;

  return (
    <>
      <Topbar
        judul="Pembayaran & refund"
        keterangan="Pembayaran dicatat manual (simulasi, tanpa payment gateway). Rentang menurut waktu bayar."
        rentang
        filter={{ venue: opsi.venue, kecamatan: [], sumber: [], perangkat: false }}
        ekspor="pembayaran"
      />
      <Konten>
        <TabPembayaran aktif="pembayaran" />
        {!bayar.ok ? (
          <GagalMuat pesan={bayar.pesan} />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border-border rounded-[14px] border bg-white p-4">
                <p className="text-muted text-[13px] font-semibold">Total diterima</p>
                <p className="font-display text-ink text-[24px] font-extrabold tabular-nums">
                  {formatRupiah(bayar.data.jumlah_total)}
                </p>
                <p className="text-muted text-[12px]">{formatAngka(bayar.data.total)} pembayaran</p>
              </div>
              {Object.entries(bayar.data.per_metode).map(([m, n]) => (
                <div key={m} className="border-border rounded-[14px] border bg-white p-4">
                  <p className="text-muted text-[13px] font-semibold">{LABEL_METODE[m] ?? m}</p>
                  <p className="font-display text-ink text-[20px] font-bold tabular-nums">{formatRupiah(n)}</p>
                </div>
              ))}
            </div>
            <Panel judul="Pembayaran" keterangan="Booking online dan walk-in">
              {bayar.data.baris.length ? (
                <>
                  <Tabel minLebar={880}>
                    <thead>
                      <tr>
                        <Th>Waktu bayar</Th>
                        <Th>Booking</Th>
                        <Th>Venue</Th>
                        <Th>Metode</Th>
                        <Th>Dicatat oleh</Th>
                        <Th angka>Jumlah</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {bayar.data.baris.map((p) => (
                        <tr key={p.id} className="border-border border-t">
                          <Td className="text-[13px] tabular-nums">{formatWaktu(p.dibayar_pada)}</Td>
                          <Td>
                            <Link href={`/admin/booking/${p.kode}`} className="font-mono font-semibold text-blue-600 hover:underline">
                              {p.kode}
                            </Link>
                            <span className="text-muted block text-[12px]">{p.sumber === 'walk_in' ? 'Walk-in' : 'Online'}</span>
                          </Td>
                          <Td>{p.venue}</Td>
                          <Td>
                            {LABEL_METODE[p.metode] ?? p.metode}
                            {p.referensi ? <span className="text-muted block text-[12px]">{p.referensi}</span> : null}
                          </Td>
                          <Td className="text-muted text-[13px]">{p.dicatat_oleh ?? '–'}</Td>
                          <Td angka>{formatRupiah(p.jumlah)}</Td>
                        </tr>
                      ))}
                    </tbody>
                  </Tabel>
                  <Paginasi
                    total={bayar.data.total}
                    hal={hal}
                    perHal={PER_HAL}
                    href={(n) => dasar({ ...(n > 1 ? { hal: String(n) } : {}), refund: tabRefund.nilai })}
                  />
                </>
              ) : (
                <p className="text-muted py-8 text-center text-[14px]">Belum ada pembayaran di rentang ini.</p>
              )}
            </Panel>
          </>
        )}

        <Panel
          judul="Refund"
          keterangan="Refund diproses manual: transfer balik di luar sistem, lalu tandai selesai."
          aksi={
            <nav aria-label="Status refund" className="flex flex-wrap gap-1">
              {TAB_REFUND.map((t) => (
                <Link
                  key={t.nilai}
                  href={dasar({ refund: t.nilai })}
                  aria-current={t.nilai === tabRefund.nilai ? 'page' : undefined}
                  className={
                    t.nilai === tabRefund.nilai
                      ? 'bg-navy-900 rounded-pill inline-flex min-h-[36px] items-center px-3 text-[13px] font-semibold text-white'
                      : 'text-ink rounded-pill hover:bg-bg inline-flex min-h-[36px] items-center px-3 text-[13px] font-semibold'
                  }
                >
                  {t.label}
                </Link>
              ))}
            </nav>
          }
        >
          {!refund.ok ? (
            <GagalMuat pesan={refund.pesan} />
          ) : refund.data.length ? (
            <Tabel minLebar={880}>
              <thead>
                <tr>
                  <Th>Dibuat</Th>
                  <Th>Booking</Th>
                  <Th>Alasan</Th>
                  <Th>Status</Th>
                  <Th angka>Jumlah</Th>
                  <Th>Aksi</Th>
                </tr>
              </thead>
              <tbody>
                {refund.data.map((x) => (
                  <tr key={x.id} className="border-border border-t">
                    <Td className="text-[13px] tabular-nums">{formatWaktu(x.dibuat_pada)}</Td>
                    <Td>
                      <Link href={`/admin/booking/${x.kode}`} className="font-mono font-semibold text-blue-600 hover:underline">
                        {x.kode}
                      </Link>
                      <span className="text-muted block text-[12px]">{x.venue}</span>
                    </Td>
                    <Td className="max-w-[280px] text-[13px]">{x.alasan}</Td>
                    <Td>
                      <Badge status={x.status} />
                      {x.selesai_pada ? (
                        <span className="text-muted block text-[12px]">{formatWaktu(x.selesai_pada)}</span>
                      ) : null}
                    </Td>
                    <Td angka>{formatRupiah(x.jumlah)}</Td>
                    <Td>
                      {x.status === 'menunggu' || x.status === 'diproses' ? (
                        <div className="flex flex-wrap gap-1.5">
                          {x.status === 'menunggu' ? (
                            <TombolAksi aksi={ubahRefundAction.bind(null, x.id, 'diproses')} sukses="Refund diproses.">
                              Diproses
                            </TombolAksi>
                          ) : null}
                          <TombolAksi aksi={ubahRefundAction.bind(null, x.id, 'selesai')} sukses="Refund selesai." variant="primary">
                            Selesai
                          </TombolAksi>
                          <TombolAksi aksi={ubahRefundAction.bind(null, x.id, 'ditolak')} sukses="Refund ditolak." variant="ghost">
                            Tolak
                          </TombolAksi>
                        </div>
                      ) : (
                        <span className="text-muted text-[13px]">{x.diproses_oleh ?? '–'}</span>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Tabel>
          ) : (
            <p className="text-muted py-8 text-center text-[14px]">Tidak ada refund di daftar ini.</p>
          )}
        </Panel>
      </Konten>
    </>
  );
}
