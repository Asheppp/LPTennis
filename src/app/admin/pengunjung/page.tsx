import Link from 'next/link';
import { BagianBaruKembali, BagianDimensi, BagianTrenPengunjung } from '@/components/admin/bagian';
import { GridKpi, KartuKpi } from '@/components/admin/kpi';
import { Topbar } from '@/components/admin/topbar';
import { Corong, GagalMuat, Heatmap, Konten, Panel, Tabel, Td, Th } from '@/components/admin/visual';
import {
  ambilCorong,
  ambilHeatmap,
  ambilRincian,
  ambilRingkasan,
  ambilTren,
} from '@/lib/admin/data';
import {
  bacaHalaman,
  bacaSatuan,
  labelBanding,
  muat,
  opsiFilter,
  type ParamHalaman,
} from '@/lib/admin/halaman';
import { formatAngka, formatPersen } from '@/lib/admin/rentang';

export const dynamic = 'force-dynamic';

function persenBaru(baru: number, unik: number): number | null {
  return unik > 0 ? Math.round((baru / unik) * 1000) / 10 : null;
}

export default async function RekapPengunjungPage({
  searchParams,
}: {
  searchParams: Promise<ParamHalaman>;
}) {
  const sp = await searchParams;
  const { r, f } = bacaHalaman(sp);
  const satuan = bacaSatuan(sp, 'hari');

  const [opsi, hasil] = await Promise.all([
    opsiFilter(),
    muat(
      Promise.all([
        ambilRingkasan(r.dari, r.sampai, f),
        ambilTren(r.dari, r.sampai, satuan, f),
        ambilCorong(r.dari, r.sampai, f),
        ambilRincian(r.dari, r.sampai, 'sumber', f),
        ambilRincian(r.dari, r.sampai, 'perangkat', f),
        ambilRincian(r.dari, r.sampai, 'venue', f),
        ambilRincian(r.dari, r.sampai, 'halaman', f),
        ambilRincian(r.dari, r.sampai, 'pencarian', f),
        ambilRincian(r.dari, r.sampai, 'kota', f),
        ambilHeatmap(r.dari, r.sampai, 'kunjungan', f),
      ]),
    ),
  ]);

  const topbar = (
    <Topbar
      judul="Rekap pengunjung"
      keterangan="Angka perkiraan: pengunjung yang menolak pencatatan tidak terhitung."
      rentang
      filter={opsi}
      ekspor="sumber"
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

  const [ringkasan, tren, corong, sumber, perangkat, venue, halaman, pencarian, kota, heatmap] =
    hasil.data;
  const a = ringkasan.saat_ini;
  const b = ringkasan.sebelumnya;
  const lbl = labelBanding(r);
  // Ambang "Perlu dicek": banyak dilihat (≥ 20 tampilan) tetapi konversi < 1%.
  const perluDicek = (t: number, k: number | null) => t >= 20 && (k ?? 0) < 1;

  return (
    <>
      {topbar}
      <Konten>
        <GridKpi>
          <KartuKpi label="Pengunjung unik" nilai={formatAngka(a.pengunjung_unik)} angka={a.pengunjung_unik} angkaLalu={b.pengunjung_unik} banding={r.banding} labelBanding={lbl} definisi="Jumlah visitor_id berbeda dalam rentang." perkiraan testId="pengunjung-unik" />
          <KartuKpi label="Kunjungan" nilai={formatAngka(a.kunjungan)} angka={a.kunjungan} angkaLalu={b.kunjungan} banding={r.banding} labelBanding={lbl} definisi="Sesi berakhir setelah 30 menit tanpa aktivitas atau pergantian hari." perkiraan />
          <KartuKpi label="Tampilan halaman" nilai={formatAngka(a.tampilan_halaman)} angka={a.tampilan_halaman} angkaLalu={b.tampilan_halaman} banding={r.banding} labelBanding={lbl} definisi="Jumlah event page_view. Tidak tersedia saat filter venue aktif." perkiraan />
          <KartuKpi label="Pengunjung baru" nilai={formatPersen(persenBaru(a.pengunjung_baru, a.pengunjung_unik))} angka={persenBaru(a.pengunjung_baru, a.pengunjung_unik)} angkaLalu={persenBaru(b.pengunjung_baru, b.pengunjung_unik)} banding={r.banding} labelBanding={lbl} definisi="Kunjungan pertama visitor_id terjadi di rentang ini." perkiraan />
          <KartuKpi label="Tampilan venue" nilai={formatAngka(a.tampilan_venue)} angka={a.tampilan_venue} angkaLalu={b.tampilan_venue} banding={r.banding} labelBanding={lbl} definisi="Jumlah event venue_view (halaman detail venue dibuka)." perkiraan />
          <KartuKpi label="Konversi" nilai={formatPersen(a.konversi)} angka={a.konversi} angkaLalu={b.konversi} banding={r.banding} labelBanding={lbl} definisi="Booking lunas ÷ kunjungan." />
        </GridKpi>

        <BagianTrenPengunjung data={tren} satuan={satuan} />

        <BagianBaruKembali
          judul="Pengunjung baru vs kembali"
          satuan={satuan}
          data={tren.map((t) => ({ mulai: t.mulai, baru: t.pengunjung_baru, kembali: t.pengunjung_kembali }))}
        />

        <Panel
          judul="Corong booking"
          keterangan="Empat langkah pertama dihitung dari sesi secara berurutan (perkiraan); langkah booking dari tabel booking."
        >
          <Corong langkah={corong} />
        </Panel>

        <div className="grid gap-5 xl:grid-cols-2">
          <BagianDimensi judul="Sumber kunjungan" dimensi="sumber" data={sumber} />
          <BagianDimensi judul="Perangkat" dimensi="perangkat" data={perangkat} />
        </div>

        <Panel
          judul="Venue paling dilihat"
          keterangan="Tampilan venue, booking lunas, dan konversi. Banyak dilihat tetapi jarang dibooking ditandai."
          className="scroll-mt-24"
        >
          <div id="venue" />
          {venue.length ? (
            <Tabel minLebar={620}>
              <thead>
                <tr>
                  <Th>Venue</Th>
                  <Th>Kecamatan</Th>
                  <Th angka>Tampilan</Th>
                  <Th angka>Booking lunas</Th>
                  <Th angka>Konversi</Th>
                </tr>
              </thead>
              <tbody>
                {venue.map((v) => {
                  const maks = Math.max(1, ...venue.map((x) => x.tampilan_venue));
                  return (
                    <tr key={v.kunci} className="border-border border-t">
                      <Td>
                        <Link href={`/venue/${v.slug}`} target="_blank" className="font-semibold hover:underline">
                          {v.label}
                        </Link>
                        {perluDicek(v.tampilan_venue, v.konversi) ? (
                          <span className="rounded-pill ml-2 bg-[#FEF3F2] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                            Perlu dicek
                          </span>
                        ) : null}
                      </Td>
                      <Td className="text-muted">{v.kecamatan}</Td>
                      <Td angka>
                        <span className="inline-flex items-center justify-end gap-2">
                          <span className="hidden h-2 w-16 rounded-full bg-[#EAF5FF] sm:inline-block" aria-hidden>
                            <span className="block h-2 rounded-full bg-[#1D4E89]" style={{ width: `${(v.tampilan_venue / maks) * 100}%` }} />
                          </span>
                          {formatAngka(v.tampilan_venue)}
                        </span>
                      </Td>
                      <Td angka>{formatAngka(v.booking_lunas)}</Td>
                      <Td angka>{formatPersen(v.konversi)}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabel>
          ) : (
            <p className="text-muted py-6 text-center text-[14px]">Belum ada venue yang dilihat di rentang ini.</p>
          )}
        </Panel>

        <div className="grid gap-5 xl:grid-cols-2">
          <Panel judul="Halaman teratas" keterangan="10 halaman dengan tampilan terbanyak">
            <DaftarAngka
              data={halaman.map((h) => ({ label: h.kunci, nilai: h.tampilan, tambahan: h.pengunjung }))}
              kolom={['Halaman', 'Tampilan', 'Pengunjung']}
            />
          </Panel>
          <Panel judul="Pencarian populer" keterangan="Kecamatan yang paling sering dicari">
            <DaftarAngka
              data={pencarian.map((p) => ({ label: p.kunci, nilai: p.jumlah }))}
              kolom={['Kecamatan', 'Pencarian']}
            />
          </Panel>
        </div>

        <div className="grid gap-5 xl:grid-cols-12">
          <Panel judul="Waktu kunjungan" keterangan="Awal kunjungan per hari dan jam (WIB)" className="xl:col-span-8">
            {heatmap.length ? (
              <Heatmap sel={heatmap} jamAwal={0} jamAkhir={23} satuan="kunjungan" />
            ) : (
              <p className="text-muted py-6 text-center text-[14px]">Belum ada kunjungan di rentang ini.</p>
            )}
          </Panel>
          <Panel judul="Kota pengunjung" keterangan="10 kota teratas (dari lokasi Netlify)" className="xl:col-span-4">
            <DaftarAngka data={kota.map((k) => ({ label: k.kunci, nilai: k.jumlah }))} kolom={['Kota', 'Kunjungan']} />
          </Panel>
        </div>
      </Konten>
    </>
  );
}

function DaftarAngka({
  data,
  kolom,
}: {
  data: Array<{ label: string; nilai: number; tambahan?: number }>;
  kolom: string[];
}) {
  if (!data.length) {
    return <p className="text-muted py-6 text-center text-[14px]">Belum ada data di rentang ini.</p>;
  }
  return (
    <Tabel minLebar={320}>
      <thead>
        <tr>
          {kolom.map((k, i) => (
            <Th key={k} angka={i > 0}>
              {k}
            </Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((d) => (
          <tr key={d.label} className="border-border border-t">
            <Td className="max-w-[260px] truncate">{d.label}</Td>
            <Td angka>{formatAngka(d.nilai)}</Td>
            {d.tambahan !== undefined ? <Td angka>{formatAngka(d.tambahan)}</Td> : null}
          </tr>
        ))}
      </tbody>
    </Tabel>
  );
}
