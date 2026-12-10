import Link from 'next/link';
import { BagianDimensi, BagianTrenRingkasan } from '@/components/admin/bagian';
import { GridKpi, KartuKpi } from '@/components/admin/kpi';
import { Topbar } from '@/components/admin/topbar';
import { Badge, GagalMuat, Konten, Panel, Tabel, Td, Th } from '@/components/admin/visual';
import {
  ambilPengaturan,
  ambilPerhatian,
  ambilRincian,
  ambilRingkasan,
  type AngkaPeriode,
} from '@/lib/admin/data';
import {
  bacaHalaman,
  labelBanding,
  muat,
  opsiFilter,
  peranPanel,
  type ParamHalaman,
} from '@/lib/admin/halaman';
import {
  formatAngka,
  formatPersen,
  formatWaktu,
  hitungPerubahan,
  paramRekap,
} from '@/lib/admin/rentang';
import { formatJam, formatRupiah } from '@/lib/format';

export const dynamic = 'force-dynamic';

const DEFINISI = {
  pengunjung:
    'Jumlah visitor_id berbeda dalam rentang. Satu orang di dua perangkat terhitung dua. Pengunjung yang menolak pencatatan tidak terhitung.',
  kunjungan:
    'Rangkaian aktivitas satu pengunjung; berakhir setelah 30 menit tanpa aktivitas atau pergantian hari.',
  lunas: 'Booking online berstatus lunas atau selesai, dihitung pada tanggal ditandai lunas.',
  pendapatan: 'Pembayaran booking online yang dicatat admin/mitra, dikurangi refund selesai.',
  konversi: 'Booking lunas ÷ kunjungan.',
  okupansi:
    'Jam terisi (lunas + walk-in + diblokir) ÷ jam buka lapangan aktif di venue yang bisa dibooking.',
};

function kartu(a: AngkaPeriode, b: AngkaPeriode) {
  return [
    {
      label: 'Pengunjung unik',
      nilai: formatAngka(a.pengunjung_unik),
      x: a.pengunjung_unik,
      y: b.pengunjung_unik,
      def: DEFINISI.pengunjung,
      perkiraan: true,
      ke: '/admin/pengunjung',
      id: 'kpi-pengunjung',
    },
    {
      label: 'Kunjungan',
      nilai: formatAngka(a.kunjungan),
      x: a.kunjungan,
      y: b.kunjungan,
      def: DEFINISI.kunjungan,
      perkiraan: true,
      ke: '/admin/pengunjung',
      id: 'kpi-kunjungan',
    },
    {
      label: 'Booking lunas',
      nilai: formatAngka(a.booking_lunas),
      x: a.booking_lunas,
      y: b.booking_lunas,
      def: DEFINISI.lunas,
      ke: '/admin/pemesan',
      id: 'kpi-lunas',
    },
    {
      label: 'Pendapatan',
      nilai: formatRupiah(a.pendapatan),
      x: a.pendapatan,
      y: b.pendapatan,
      def: DEFINISI.pendapatan,
      ke: '/admin/pembayaran',
      id: 'kpi-pendapatan',
    },
    {
      label: 'Konversi',
      nilai: formatPersen(a.konversi),
      x: a.konversi,
      y: b.konversi,
      def: DEFINISI.konversi,
      ke: '/admin/pengunjung',
      id: 'kpi-konversi',
    },
    {
      label: 'Okupansi',
      nilai: formatPersen(a.okupansi),
      x: a.okupansi,
      y: b.okupansi,
      def: DEFINISI.okupansi,
      ke: '/admin/pemesan',
      id: 'kpi-okupansi',
    },
  ];
}

export default async function RingkasanPage({
  searchParams,
}: {
  searchParams: Promise<ParamHalaman>;
}) {
  const sp = await searchParams;
  const { r, f } = bacaHalaman(sp);
  const q = paramRekap(r, f).toString();
  // Pemantau hanya melihat angka rekap: tanpa panel operasional, aktivitas, dan pengaturan.
  const admin = (await peranPanel()) === 'admin';

  const [opsi, hasil] = await Promise.all([
    opsiFilter(),
    muat(
      Promise.all([
        ambilRingkasan(r.dari, r.sampai, f),
        admin ? ambilPerhatian() : Promise.resolve(null),
        ambilRincian(r.dari, r.sampai, 'sumber', f),
        ambilRincian(r.dari, r.sampai, 'venue', f),
        admin ? ambilPengaturan() : Promise.resolve(null),
      ]),
    ),
  ]);

  const topbar = (
    <Topbar
      judul="Ringkasan"
      keterangan="Angka pengunjung adalah perkiraan; booking dan pendapatan selalu lengkap."
      rentang
      filter={opsi}
      ekspor="ringkasan"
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

  const [ringkasan, perhatian, sumber, venue, pengaturan] = hasil.data;
  const a = ringkasan.saat_ini;
  const b = ringkasan.sebelumnya;
  const instruksi =
    pengaturan && typeof pengaturan.instruksi_bayar === 'string' ? pengaturan.instruksi_bayar : '';

  return (
    <>
      {topbar}
      <Konten>
        {admin && (instruksi.includes('[NAMA BANK]') || !instruksi.trim()) ? (
          <div
            role="status"
            className="rounded-control text-navy-900 border border-amber-300 bg-amber-100 px-4 py-3 text-[14px] font-medium"
          >
            Instruksi pembayaran belum diisi. Lengkapi di{' '}
            <Link href="/admin/pengaturan" className="font-semibold underline">
              Pengaturan
            </Link>{' '}
            sebelum menerima booking sungguhan.
          </div>
        ) : null}

        <GridKpi>
          {kartu(a, b).map((k) => (
            <KartuKpi
              key={k.label}
              label={k.label}
              nilai={k.nilai}
              angka={k.x}
              angkaLalu={k.y}
              banding={r.banding}
              labelBanding={labelBanding(r)}
              definisi={k.def}
              perkiraan={k.perkiraan}
              href={`${admin || !k.ke.startsWith('/admin/pembayaran') ? k.ke : '/admin/pemesan'}?${q}`}
              testId={k.id}
            />
          ))}
        </GridKpi>

        <div className="grid gap-5 xl:grid-cols-12">
          <div className={admin ? 'min-w-0 xl:col-span-8' : 'min-w-0 xl:col-span-12'}>
            <BagianTrenRingkasan
              data={ringkasan.tren}
              perubahan={hitungPerubahan(a.kunjungan, b.kunjungan).persen}
            />
          </div>
          {perhatian ? (
            <Panel judul="Perlu perhatian" className="xl:col-span-4">
              <ul className="divide-border divide-y text-[14px]">
                <BarisPerhatian
                  href="/admin/antrian"
                  label="Menunggu konfirmasi"
                  jumlah={perhatian.menunggu_konfirmasi}
                  mendesak={perhatian.hampir_hangus > 0}
                  catatan={
                    perhatian.hampir_hangus > 0
                      ? `${perhatian.hampir_hangus} hampir hangus (< 10 menit)`
                      : undefined
                  }
                />
                <BarisPerhatian
                  href="/admin/antrian?tab=bayar"
                  label="Menunggu bayar"
                  jumlah={perhatian.menunggu_bayar}
                />
                <BarisPerhatian
                  href="/admin/pengajuan"
                  label="Pengajuan venue menunggu"
                  jumlah={perhatian.pengajuan_menunggu}
                />
                <BarisPerhatian
                  href="/admin/pembayaran"
                  label="Refund menunggu"
                  jumlah={perhatian.refund_menunggu}
                />
                <BarisPerhatian
                  href="/admin/venue"
                  label="Venue tayang tanpa foto"
                  jumlah={perhatian.venue_tanpa_foto.length}
                />
              </ul>
              {perhatian.antrian.length ? (
                <div className="mt-3">
                  <p className="text-muted text-[12px] font-semibold uppercase">Batas terdekat</p>
                  <ul className="mt-1 space-y-1.5 text-[13px]">
                    {perhatian.antrian.slice(0, 5).map((x) => (
                      <li key={x.kode} className="flex items-center justify-between gap-2">
                        <Link
                          href={`/admin/booking/${x.kode}`}
                          className="text-ink font-semibold hover:underline"
                        >
                          {x.kode}
                        </Link>
                        <span className="text-muted truncate">
                          {x.venue} · {formatJam(x.jam_mulai)}
                        </span>
                        <span className="text-muted tabular-nums">
                          {formatWaktu(x.ditahan_sampai).split(', ')[1]}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Panel>
          ) : null}
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <BagianDimensi judul="Sumber kunjungan" dimensi="sumber" data={sumber} />
          <Panel
            judul="Venue teratas"
            keterangan="Tampilan venue dan booking lunas"
            aksi={
              <Link
                href={`/admin/pengunjung?${q}#venue`}
                className="text-[13px] font-semibold text-blue-600 hover:underline"
              >
                Lihat semua
              </Link>
            }
          >
            {venue.length ? (
              <Tabel minLebar={420}>
                <thead>
                  <tr>
                    <Th>Venue</Th>
                    <Th angka>Tampilan</Th>
                    <Th angka>Lunas</Th>
                    <Th angka>Konversi</Th>
                  </tr>
                </thead>
                <tbody>
                  {venue.slice(0, 6).map((v) => (
                    <tr key={v.kunci} className="border-border border-t">
                      <Td>{v.label}</Td>
                      <Td angka>{formatAngka(v.tampilan_venue)}</Td>
                      <Td angka>{formatAngka(v.booking_lunas)}</Td>
                      <Td angka>{formatPersen(v.konversi)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Tabel>
            ) : (
              <p className="text-muted py-6 text-center text-[14px]">
                Belum ada venue yang dilihat di rentang ini.
              </p>
            )}
          </Panel>
        </div>

        {perhatian ? (
          <Panel judul="Aktivitas terbaru" keterangan="10 booking dan pengajuan terakhir">
            {perhatian.terbaru.length ? (
              <Tabel minLebar={560}>
                <thead>
                  <tr>
                    <Th>Waktu</Th>
                    <Th>Jenis</Th>
                    <Th>Kode / venue</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody>
                  {perhatian.terbaru.map((t) => (
                    <tr key={`${t.jenis}-${t.kode ?? t.id}`} className="border-border border-t">
                      <Td className="tabular-nums">{formatWaktu(t.waktu)}</Td>
                      <Td>
                        {t.jenis === 'booking'
                          ? t.sumber === 'walk_in'
                            ? 'Walk-in'
                            : 'Booking'
                          : 'Pengajuan venue'}
                      </Td>
                      <Td>
                        {t.jenis === 'booking' ? (
                          <Link
                            href={`/admin/booking/${t.kode}`}
                            className="font-semibold hover:underline"
                          >
                            {t.kode}
                          </Link>
                        ) : (
                          <Link href="/admin/pengajuan" className="font-semibold hover:underline">
                            Pengajuan
                          </Link>
                        )}{' '}
                        <span className="text-muted">· {t.venue}</span>
                      </Td>
                      <Td>
                        <Badge status={t.status} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Tabel>
            ) : (
              <p className="text-muted py-6 text-center text-[14px]">Belum ada aktivitas.</p>
            )}
          </Panel>
        ) : null}
      </Konten>
    </>
  );
}

function BarisPerhatian({
  href,
  label,
  jumlah,
  mendesak,
  catatan,
}: {
  href: string;
  label: string;
  jumlah: number;
  mendesak?: boolean;
  catatan?: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-[44px] items-center justify-between gap-3 py-1.5 hover:underline"
      >
        <span>
          <span className="text-ink">{label}</span>
          {catatan ? (
            <span className="block text-[12px] font-semibold text-[#B91C1C]">{catatan}</span>
          ) : null}
        </span>
        <span
          className={`rounded-pill min-w-[28px] px-2 py-0.5 text-center text-[13px] font-bold tabular-nums ${
            jumlah === 0
              ? 'bg-bg text-muted'
              : mendesak
                ? 'bg-[#B91C1C] text-white'
                : 'text-navy-900 bg-sky-100'
          }`}
        >
          {jumlah}
        </span>
      </Link>
    </li>
  );
}
