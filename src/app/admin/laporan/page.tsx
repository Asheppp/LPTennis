import { TombolCetak } from '@/components/admin/tombol-cetak';
import { Topbar } from '@/components/admin/topbar';
import { GagalMuat, Konten, Panel, Tabel, Td, Th } from '@/components/admin/visual';
import { Button } from '@/components/ui/button';
import {
  ambilPerformaVenue,
  ambilRincian,
  ambilRingkasan,
  type AngkaPeriode,
} from '@/lib/admin/data';
import { ambilTeks, muat, type ParamHalaman } from '@/lib/admin/halaman';
import {
  bacaBulan,
  FILTER_KOSONG,
  daftarBulan,
  formatAngka,
  formatPerubahan,
  formatPersen,
  hitungPerubahan,
  labelBulan,
  rentangBulan,
} from '@/lib/admin/rentang';
import { formatRupiah } from '@/lib/format';
import { getWibTodayString } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

const TANPA_FILTER = FILTER_KOSONG;

type Baris = {
  label: string;
  ambil: (a: AngkaPeriode) => number | null;
  format: (n: number | null) => string;
};

const BARIS: Baris[] = [
  { label: 'Kunjungan', ambil: (a) => a.kunjungan, format: formatAngka },
  { label: 'Pengunjung unik', ambil: (a) => a.pengunjung_unik, format: formatAngka },
  { label: 'Pengunjung baru', ambil: (a) => a.pengunjung_baru, format: formatAngka },
  { label: 'Tampilan halaman venue', ambil: (a) => a.tampilan_venue, format: formatAngka },
  { label: 'Booking diajukan', ambil: (a) => a.booking_diajukan, format: formatAngka },
  { label: 'Booking lunas', ambil: (a) => a.booking_lunas, format: formatAngka },
  { label: 'Booking batal', ambil: (a) => a.booking_batal, format: formatAngka },
  { label: 'Konversi kunjungan ke booking', ambil: (a) => a.konversi, format: formatPersen },
  { label: 'Pemesan unik', ambil: (a) => a.pemesan_unik, format: formatAngka },
  { label: 'Pemesan baru', ambil: (a) => a.pemesan_baru, format: formatAngka },
  {
    label: 'Pendapatan venue (booking lunas)',
    ambil: (a) => a.pendapatan,
    format: (n) => formatRupiah(n ?? 0),
  },
  {
    label: 'Rata-rata nilai booking',
    ambil: (a) => a.rata_nilai_booking,
    format: (n) => (n == null ? '–' : formatRupiah(n)),
  },
  { label: 'Okupansi', ambil: (a) => a.okupansi, format: formatPersen },
];

/** Laporan bulanan satu halaman yang bisa dicetak / disimpan sebagai PDF (PRD-ADMIN AD-41). */
export default async function LaporanBulananPage({
  searchParams,
}: {
  searchParams: Promise<ParamHalaman>;
}) {
  const sp = await searchParams;
  const hariIni = getWibTodayString();
  const bulan = bacaBulan(ambilTeks(sp, 'bulan'), hariIni);
  const { dari, sampai } = rentangBulan(bulan);
  const hasil = await muat(
    Promise.all([
      ambilRingkasan(dari, sampai, TANPA_FILTER),
      ambilRincian(dari, sampai, 'sumber', TANPA_FILTER),
      ambilPerformaVenue(dari, sampai, TANPA_FILTER),
    ]),
  );

  return (
    <>
      <Topbar
        judul="Laporan bulanan"
        keterangan="Ringkasan satu bulan untuk dibagikan. Tanpa data pribadi pemesan."
        aksi={<TombolCetak />}
      />
      <Konten>
        <form method="get" className="flex flex-wrap items-end gap-2 print:hidden">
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
          <Button
            type="submit"
            variant="secondary"
            className="min-h-[40px] pointer-coarse:min-h-[44px]"
          >
            Tampilkan
          </Button>
        </form>

        <header className="border-border border-b pb-3">
          <p className="text-muted text-[12px] font-semibold tracking-wide uppercase">
            LP Tennis · Laporan bulanan
          </p>
          <h2
            className="font-display text-ink text-[26px] font-extrabold"
            data-testid="judul-laporan"
          >
            {labelBulan(bulan)}
          </h2>
          <p className="text-muted text-[13px]">
            Periode {dari} s.d. {sampai} (WIB), dibandingkan dengan bulan sebelumnya. Data contoh,
            bukan transaksi sungguhan.
          </p>
        </header>

        {!hasil.ok ? (
          <GagalMuat pesan={hasil.pesan} />
        ) : (
          (() => {
            const [ringkas, sumber, venue] = hasil.data;
            const atas = [...venue].sort((a, b) => b.pendapatan - a.pendapatan).slice(0, 10);
            return (
              <div className="grid gap-4 lg:grid-cols-2 print:block print:space-y-4">
                <Panel judul="Angka utama">
                  <Tabel minLebar={0}>
                    <thead>
                      <tr>
                        <Th>Metrik</Th>
                        <Th angka>{labelBulan(bulan)}</Th>
                        <Th angka>Bulan lalu</Th>
                        <Th angka>Perubahan</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {BARIS.map((b) => {
                        const kini = b.ambil(ringkas.saat_ini);
                        const lalu = b.ambil(ringkas.sebelumnya);
                        return (
                          <tr key={b.label} className="border-border border-t">
                            <Td>{b.label}</Td>
                            <Td angka>
                              <strong>{b.format(kini)}</strong>
                            </Td>
                            <Td angka className="text-muted">
                              {b.format(lalu)}
                            </Td>
                            <Td angka>{formatPerubahan(hitungPerubahan(kini, lalu))}</Td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Tabel>
                </Panel>
                <Panel judul="Sumber kunjungan">
                  {sumber.length ? (
                    <Tabel minLebar={0}>
                      <thead>
                        <tr>
                          <Th>Sumber</Th>
                          <Th angka>Kunjungan</Th>
                          <Th angka>Booking lunas</Th>
                          <Th angka>Konversi</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {sumber.map((s) => (
                          <tr key={s.kunci} className="border-border border-t">
                            <Td>{s.kunci}</Td>
                            <Td angka>{formatAngka(s.kunjungan)}</Td>
                            <Td angka>{formatAngka(s.booking_lunas)}</Td>
                            <Td angka>{formatPersen(s.konversi)}</Td>
                          </tr>
                        ))}
                      </tbody>
                    </Tabel>
                  ) : (
                    <p className="text-muted py-6 text-center text-[14px]">Belum ada kunjungan.</p>
                  )}
                </Panel>
                <div className="lg:col-span-2">
                  <Panel
                    judul="Venue teratas"
                    keterangan="Diurutkan menurut pendapatan booking lunas."
                  >
                    {atas.length ? (
                      <Tabel minLebar={640}>
                        <thead>
                          <tr>
                            <Th>Venue</Th>
                            <Th angka>Booking lunas</Th>
                            <Th angka>Jam terjual</Th>
                            <Th angka>Pendapatan</Th>
                            <Th angka>Okupansi</Th>
                            <Th angka>Pembatalan</Th>
                          </tr>
                        </thead>
                        <tbody>
                          {atas.map((v) => (
                            <tr key={v.venue_id} className="border-border border-t">
                              <Td>
                                <span className="font-semibold">{v.nama}</span>
                                <span className="text-muted block text-[12px]">{v.kecamatan}</span>
                              </Td>
                              <Td angka>{formatAngka(v.booking_lunas)}</Td>
                              <Td angka>{formatAngka(v.jam_terjual)}</Td>
                              <Td angka>{formatRupiah(v.pendapatan)}</Td>
                              <Td angka>{formatPersen(v.okupansi)}</Td>
                              <Td angka>{formatAngka(v.pembatalan)}</Td>
                            </tr>
                          ))}
                        </tbody>
                      </Tabel>
                    ) : (
                      <p className="text-muted py-6 text-center text-[14px]">
                        Belum ada data venue.
                      </p>
                    )}
                  </Panel>
                </div>
              </div>
            );
          })()
        )}
      </Konten>
    </>
  );
}
