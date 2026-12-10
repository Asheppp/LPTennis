'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import {
  GrafikBatangHorizontal,
  GrafikBatangTumpuk,
  GrafikGaris,
  KartuGrafik,
  WARNA_KATEGORI,
} from '@/components/admin/grafik';
import {
  formatAngka,
  formatPersen,
  formatTanggalPendek,
  hitungPerubahan,
  formatPerubahan,
} from '@/lib/admin/rentang';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/format';

/**
 * Bagian grafik siap pakai untuk halaman admin (server component hanya mengirim data biasa;
 * kolom tabel dan formatter dibuat di sini).
 */

type Satuan = 'hari' | 'minggu' | 'bulan';

function labelPeriode(satuan: Satuan) {
  return (x: string) => {
    if (satuan === 'bulan') {
      const [t, b] = x.split('-');
      return `${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Number(b) - 1]} ${t}`;
    }
    return satuan === 'minggu' ? `Mg ${formatTanggalPendek(x, true)}` : formatTanggalPendek(x, true);
  };
}

function PilihSatuanIsi({ satuan }: { satuan: Satuan }) {
  const sp = useSearchParams();
  const pathname = usePathname();
  return (
    <div role="group" aria-label="Satuan waktu" className="rounded-control border-border-strong inline-flex border p-0.5">
      {(['hari', 'minggu', 'bulan'] as const).map((s) => {
        const p = new URLSearchParams(sp?.toString() ?? '');
        p.set('satuan', s);
        return (
          <Link
            key={s}
            href={`${pathname}?${p.toString()}`}
            scroll={false}
            aria-current={s === satuan ? 'true' : undefined}
            className={cn(
              'inline-flex min-h-[32px] items-center rounded-[8px] px-2.5 text-[13px] font-semibold capitalize',
              s === satuan ? 'bg-navy-900 text-white' : 'text-ink hover:bg-bg',
            )}
          >
            {s}
          </Link>
        );
      })}
    </div>
  );
}

function PilihSatuan({ satuan }: { satuan: Satuan }) {
  return (
    <Suspense fallback={null}>
      <PilihSatuanIsi satuan={satuan} />
    </Suspense>
  );
}

interface TitikTren {
  mulai: string;
  kunjungan: number;
  tampilan_halaman: number;
  pengunjung_unik: number;
  pengunjung_baru: number;
  pengunjung_kembali: number;
  booking_lunas: number;
  pendapatan: number;
}

/** Tren kunjungan + booking lunas (AD-02), booking di sumbu kanan putus-putus. */
export function BagianTrenRingkasan({ data, perubahan }: { data: TitikTren[]; perubahan: number | null }) {
  const total = data.reduce((a, d) => a + d.kunjungan, 0);
  return (
    <KartuGrafik
      judul="Tren kunjungan dan booking lunas"
      keterangan="Per hari, WIB"
      ringkasanAria={`Kunjungan ${formatAngka(total)} di rentang ini${perubahan === null ? '' : `, ${perubahan >= 0 ? 'naik' : 'turun'} ${formatPersen(Math.abs(perubahan))} dibanding periode sebelumnya`}.`}
      data={data}
      kolom={[
        { label: 'Tanggal', nilai: (d) => formatTanggalPendek(d.mulai) },
        { label: 'Kunjungan', nilai: (d) => formatAngka(d.kunjungan), angka: true },
        { label: 'Booking lunas', nilai: (d) => formatAngka(d.booking_lunas), angka: true },
        { label: 'Pendapatan', nilai: (d) => formatRupiah(d.pendapatan), angka: true },
      ]}
    >
      <GrafikGaris
        data={data}
        sumbuX="mulai"
        labelX={labelPeriode('hari')}
        seri={[
          { kunci: 'kunjungan', label: 'Kunjungan', warna: WARNA_KATEGORI[0]! },
          { kunci: 'booking_lunas', label: 'Booking lunas', warna: WARNA_KATEGORI[1]!, kanan: true },
        ]}
      />
    </KartuGrafik>
  );
}

/** Tren pengunjung (AD-10) dengan pilihan hari/minggu/bulan. */
export function BagianTrenPengunjung({ data, satuan }: { data: TitikTren[]; satuan: Satuan }) {
  const lbl = labelPeriode(satuan);
  return (
    <KartuGrafik
      judul="Tren pengunjung"
      keterangan={`Per ${satuan}, WIB · angka perkiraan`}
      ringkasanAria={`Tren pengunjung unik, kunjungan, dan tampilan halaman per ${satuan}.`}
      aksi={<PilihSatuan satuan={satuan} />}
      data={data}
      kolom={[
        { label: 'Periode', nilai: (d) => lbl(d.mulai) },
        { label: 'Pengunjung unik', nilai: (d) => formatAngka(d.pengunjung_unik), angka: true },
        { label: 'Kunjungan', nilai: (d) => formatAngka(d.kunjungan), angka: true },
        { label: 'Tampilan halaman', nilai: (d) => formatAngka(d.tampilan_halaman), angka: true },
      ]}
    >
      <GrafikGaris
        data={data}
        sumbuX="mulai"
        labelX={lbl}
        seri={[
          { kunci: 'pengunjung_unik', label: 'Pengunjung unik', warna: WARNA_KATEGORI[0]! },
          { kunci: 'kunjungan', label: 'Kunjungan', warna: WARNA_KATEGORI[2]! },
          { kunci: 'tampilan_halaman', label: 'Tampilan halaman', warna: WARNA_KATEGORI[1]! },
        ]}
      />
    </KartuGrafik>
  );
}

/** Pengunjung baru vs kembali (AD-11) atau pemesan baru vs kembali (desain 6.3). */
export function BagianBaruKembali({
  judul,
  data,
  satuan,
}: {
  judul: string;
  data: Array<{ mulai: string; baru: number; kembali: number }>;
  satuan: Satuan;
}) {
  const lbl = labelPeriode(satuan);
  const baru = data.reduce((a, d) => a + d.baru, 0);
  const kembali = data.reduce((a, d) => a + d.kembali, 0);
  const isi = data.filter((d) => d.baru + d.kembali > 0).length ? data : [];
  return (
    <KartuGrafik
      judul={judul}
      keterangan={`Per ${satuan} · baru ${formatAngka(baru)}, kembali ${formatAngka(kembali)}${baru + kembali > 0 ? ` (${formatPersen(Math.round((baru / (baru + kembali)) * 1000) / 10)} baru)` : ''}`}
      ringkasanAria={`${judul}: baru ${baru}, kembali ${kembali}.`}
      aksi={<PilihSatuan satuan={satuan} />}
      data={isi}
      kolom={[
        { label: 'Periode', nilai: (d) => lbl(d.mulai) },
        { label: 'Baru', nilai: (d) => formatAngka(d.baru), angka: true },
        { label: 'Kembali', nilai: (d) => formatAngka(d.kembali), angka: true },
      ]}
    >
      <GrafikBatangTumpuk
        data={isi}
        sumbuX="mulai"
        labelX={lbl}
        seri={[
          { kunci: 'baru', label: 'Baru', warna: WARNA_KATEGORI[0]! },
          { kunci: 'kembali', label: 'Kembali', warna: WARNA_KATEGORI[2]! },
        ]}
      />
    </KartuGrafik>
  );
}

interface BarisDimensi {
  kunci: string;
  kunjungan: number;
  pengunjung: number;
  booking_lunas: number;
  konversi: number | null;
}

const LABEL_PERANGKAT: Record<string, string> = { hp: 'HP', tablet: 'Tablet', desktop: 'Desktop' };

/** Sumber kunjungan / perangkat (AD-12, AD-13): batang horizontal + tabel. Maks 6 kategori. */
export function BagianDimensi({
  judul,
  dimensi,
  data,
}: {
  judul: string;
  dimensi: 'sumber' | 'perangkat';
  data: BarisDimensi[];
}) {
  const label = (k: string) => (dimensi === 'perangkat' ? (LABEL_PERANGKAT[k] ?? k) : k);
  // Maksimal 6 kategori; sisanya digabung ke "Lainnya" (selalu terakhir).
  const urut = [...data].sort((a, b) => b.kunjungan - a.kunjungan);
  const utama = urut.filter((d) => d.kunci !== 'Lainnya').slice(0, 5);
  const sisa = urut.filter((d) => !utama.includes(d));
  const gabung = sisa.length
    ? [
        ...utama,
        sisa.reduce(
          (a, d) => ({
            kunci: 'Lainnya',
            kunjungan: a.kunjungan + d.kunjungan,
            pengunjung: a.pengunjung + d.pengunjung,
            booking_lunas: a.booking_lunas + d.booking_lunas,
            konversi: null,
          }),
          { kunci: 'Lainnya', kunjungan: 0, pengunjung: 0, booking_lunas: 0, konversi: null } as BarisDimensi,
        ),
      ]
    : utama;
  const tampil = gabung.map((d) => ({
    ...d,
    label: label(d.kunci),
    konversi: d.kunjungan > 0 ? Math.round((d.booking_lunas / d.kunjungan) * 10000) / 100 : null,
  }));
  return (
    <KartuGrafik
      judul={judul}
      keterangan="Kunjungan, pengunjung, booking lunas, dan konversi"
      ringkasanAria={`${judul}: ${tampil.map((d) => `${d.label} ${d.kunjungan} kunjungan`).join(', ')}.`}
      data={tampil}
      kolom={[
        { label: dimensi === 'sumber' ? 'Sumber' : 'Perangkat', nilai: (d) => d.label },
        { label: 'Kunjungan', nilai: (d) => formatAngka(d.kunjungan), angka: true },
        { label: 'Pengunjung', nilai: (d) => formatAngka(d.pengunjung), angka: true },
        { label: 'Booking lunas', nilai: (d) => formatAngka(d.booking_lunas), angka: true },
        { label: 'Konversi', nilai: (d) => formatPersen(d.konversi), angka: true },
      ]}
    >
      <GrafikBatangHorizontal data={tampil} kunciLabel="label" kunciNilai="kunjungan" labelNilai="Kunjungan" />
    </KartuGrafik>
  );
}

/** Teks perubahan kecil untuk ringkasan aria. */
export function teksPerubahan(a: number | null, b: number | null): string {
  return formatPerubahan(hitungPerubahan(a, b));
}
