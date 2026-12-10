import Link from 'next/link';
import { BagianBaruKembali } from '@/components/admin/bagian';
import { GridKpi, KartuKpi } from '@/components/admin/kpi';
import { Topbar } from '@/components/admin/topbar';
import { GagalMuat, Heatmap, Konten, Panel, Tabel, Td, Th } from '@/components/admin/visual';
import { buttonVariants } from '@/components/ui/button';
import { ambilHeatmap, ambilPerformaVenue, ambilRingkasanPemesan } from '@/lib/admin/data';
import {
  bacaHalaman,
  bacaSatuan,
  labelBanding,
  muat,
  opsiFilter,
  peranPanel,
  type ParamHalaman,
} from '@/lib/admin/halaman';
import { formatAngka, formatPersen } from '@/lib/admin/rentang';
import { formatRupiah } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function RekapPemesanPage({
  searchParams,
}: {
  searchParams: Promise<ParamHalaman>;
}) {
  const sp = await searchParams;
  const { r, f } = bacaHalaman(sp);
  const satuan = bacaSatuan(sp, 'minggu');
  const admin = (await peranPanel()) === 'admin';

  const [opsi, hasil] = await Promise.all([
    opsiFilter(),
    muat(
      Promise.all([
        ambilRingkasanPemesan(r.dari, r.sampai, satuan, f),
        ambilPerformaVenue(r.dari, r.sampai, f),
        ambilHeatmap(r.dari, r.sampai, 'booking', f),
      ]),
    ),
  ]);

  const topbar = (
    <Topbar
      judul="Rekap pemesan"
      keterangan="Dari booking online yang lunas. Angka booking selalu lengkap."
      rentang
      filter={opsi}
      ekspor="venue"
      aksi={
        admin ? (
          <Link href="/admin/pemesan/daftar" className={buttonVariants({ variant: 'secondary' })}>
            Daftar pemesan
          </Link>
        ) : undefined
      }
    />
  );
  if (!hasil.ok) {
    return (
      <>
        {topbar}
        <Konten>
          <GagalMuat pesan={hasil.pesan} />
        </Konten>
      </>
    );
  }

  const [pemesan, performa, heatmap] = hasil.data;
  const a = pemesan.saat_ini;
  const b = pemesan.sebelumnya;
  const lbl = labelBanding(r);

  return (
    <>
      {topbar}
      <Konten>
        <GridKpi>
          <KartuKpi label="Pemesan unik" nilai={formatAngka(a.pemesan_unik)} angka={a.pemesan_unik} angkaLalu={b.pemesan_unik} banding={r.banding} labelBanding={lbl} definisi="Jumlah pemesan berbeda yang membuat booking lunas." />
          <KartuKpi label="Pemesan baru" nilai={formatAngka(a.pemesan_baru)} angka={a.pemesan_baru} angkaLalu={b.pemesan_baru} banding={r.banding} labelBanding={lbl} definisi="Booking lunas pertamanya terjadi di rentang ini." />
          <KartuKpi label="Rata-rata booking per pemesan" nilai={a.rata_booking_per_pemesan === null ? '–' : String(a.rata_booking_per_pemesan).replace('.', ',')} angka={a.rata_booking_per_pemesan} angkaLalu={b.rata_booking_per_pemesan} banding={r.banding} labelBanding={lbl} definisi="Booking lunas ÷ pemesan unik." />
          <KartuKpi label="Rata-rata nilai booking" nilai={a.rata_nilai_booking === null ? '–' : formatRupiah(a.rata_nilai_booking)} angka={a.rata_nilai_booking} angkaLalu={b.rata_nilai_booking} banding={r.banding} labelBanding={lbl} definisi="Pendapatan ÷ booking lunas." />
          <KartuKpi label="Booking lunas" nilai={formatAngka(a.booking_lunas)} angka={a.booking_lunas} angkaLalu={b.booking_lunas} banding={r.banding} labelBanding={lbl} definisi="Booking online berstatus lunas atau selesai." />
          <KartuKpi label="Pembatalan" nilai={formatAngka(a.booking_batal)} angka={a.booking_batal} angkaLalu={b.booking_batal} banding={r.banding} labelBanding={lbl} definisi="Booking ditolak, dibatalkan, atau hangus." kebalik />
        </GridKpi>

        <BagianBaruKembali judul="Pemesan baru vs kembali" data={pemesan.tren} satuan={satuan} />

        <Panel judul="Booking per venue" keterangan="Booking online lunas, walk-in, jam terjual, pendapatan, okupansi, dan pembatalan">
          {performa.length ? (
            <Tabel minLebar={820}>
              <thead>
                <tr>
                  <Th>Venue</Th>
                  <Th angka>Booking lunas</Th>
                  <Th angka>Walk-in</Th>
                  <Th angka>Jam terjual</Th>
                  <Th angka>Pendapatan</Th>
                  <Th angka>Okupansi</Th>
                  <Th angka>Pembatalan</Th>
                </tr>
              </thead>
              <tbody>
                {performa.map((v) => (
                  <tr key={v.venue_id} className="border-border border-t">
                    <Td>
                      <span className="font-semibold">{v.nama}</span>
                      <span className="text-muted block text-[12px]">{v.kecamatan}</span>
                    </Td>
                    <Td angka>{formatAngka(v.booking_lunas)}</Td>
                    <Td angka>{formatAngka(v.walk_in)}</Td>
                    <Td angka>{formatAngka(v.jam_terjual)}</Td>
                    <Td angka>{formatRupiah(v.pendapatan)}</Td>
                    <Td angka>{formatPersen(v.okupansi)}</Td>
                    <Td angka>{formatAngka(v.pembatalan)}</Td>
                  </tr>
                ))}
              </tbody>
            </Tabel>
          ) : (
            <p className="text-muted py-6 text-center text-[14px]">Belum ada venue yang bisa dibooking.</p>
          )}
        </Panel>

        <Panel judul="Jam ramai" keterangan="Jam terisi booking lunas (termasuk walk-in) per hari dan jam, WIB">
          {heatmap.length ? (
            <Heatmap sel={heatmap} satuan="jam terisi" />
          ) : (
            <p className="text-muted py-6 text-center text-[14px]">Belum ada booking lunas di rentang ini.</p>
          )}
        </Panel>
      </Konten>
    </>
  );
}
