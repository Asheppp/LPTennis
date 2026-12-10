import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { formatRupiah } from '@/lib/format';
import { addDaysToWibDateString, formatWibDateLabel, getWibTodayString } from '@/lib/timezone';
import type { PembayaranItem, VenueMitra } from '@/lib/mitra/data';
import { labelJam } from './bersama';

export interface PropsTabPembayaran {
  venue: VenueMitra;
  pembayaran: PembayaranItem[];
  dari: string;
  sampai: string;
}

const METODE: Record<string, string> = {
  transfer: 'Transfer',
  qris: 'QRIS',
  tunai: 'Tunai',
  lainnya: 'Lainnya',
};

function waktuWib(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function TabPembayaran({ venue, pembayaran, dari, sampai }: PropsTabPembayaran) {
  const hariIni = getWibTodayString();
  const total = pembayaran.reduce((n, p) => n + p.jumlah, 0);
  const perMetode = pembayaran.reduce<Record<string, number>>((acc, p) => {
    acc[p.metode] = (acc[p.metode] ?? 0) + p.jumlah;
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-ink text-[20px] font-bold">Riwayat pembayaran</h2>
            <p className="text-muted text-[13px]">
              {formatWibDateLabel(dari).fullLabel} – {formatWibDateLabel(sampai).fullLabel}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              {
                label: '7 hari terakhir',
                dari: addDaysToWibDateString(hariIni, -6),
                sampai: hariIni,
              },
              {
                label: '30 hari terakhir',
                dari: addDaysToWibDateString(hariIni, -29),
                sampai: hariIni,
              },
            ].map((r) => (
              <Link
                key={r.label}
                href={`/mitra?venue=${venue.id}&tab=pembayaran&dari=${r.dari}&sampai=${r.sampai}`}
                className="rounded-pill border-border-strong text-ink hover:bg-bg inline-flex min-h-[44px] items-center border px-4 text-[13px] font-semibold"
              >
                {r.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border-border rounded-card-sm border p-4">
            <p className="text-muted text-[13px] font-medium">Total diterima</p>
            <p className="font-display text-ink mt-1 text-[22px] font-extrabold">
              {formatRupiah(total)}
            </p>
          </div>
          {Object.entries(perMetode).map(([metode, jumlah]) => (
            <div key={metode} className="border-border rounded-card-sm border p-4">
              <p className="text-muted text-[13px] font-medium">{METODE[metode] ?? metode}</p>
              <p className="font-display text-ink mt-1 text-[22px] font-extrabold">
                {formatRupiah(jumlah)}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
          <caption className="sr-only">Riwayat pembayaran venue {venue.nama}</caption>
          <thead>
            <tr className="border-border border-b">
              {['Dibayar', 'Kode', 'Pemesan', 'Jadwal', 'Metode', 'Jumlah', 'Referensi'].map(
                (h) => (
                  <th key={h} scope="col" className="text-muted px-4 py-3 font-semibold">
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {pembayaran.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-muted px-4 py-8 text-center">
                  Belum ada pembayaran pada rentang tanggal ini.
                </td>
              </tr>
            ) : null}
            {pembayaran.map((p, i) => (
              <tr key={`${p.kode}-${p.dibayarPada}-${i}`}>
                <td className="text-muted px-4 py-3 whitespace-nowrap">
                  {waktuWib(p.dibayarPada)}
                </td>
                <td className="text-ink px-4 py-3 font-semibold whitespace-nowrap">{p.kode}</td>
                <td className="text-ink px-4 py-3">{p.pemesanNama}</td>
                <td className="px-4 py-3">
                  <span className="text-ink block">{formatWibDateLabel(p.tanggal).fullLabel}</span>
                  <span className="text-muted text-[12px]">
                    {labelJam(p.jamMulai)} · {p.courtNama}
                  </span>
                </td>
                <td className="text-muted px-4 py-3">{METODE[p.metode] ?? p.metode}</td>
                <td className="text-ink px-4 py-3 font-semibold whitespace-nowrap">
                  {formatRupiah(p.jumlah)}
                </td>
                <td className="text-muted px-4 py-3">{p.referensi ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
