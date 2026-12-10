import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { formatRupiah } from '@/lib/format';
import { addDaysToWibDateString, formatWibDateLabel, getWibTodayString } from '@/lib/timezone';
import type { BookingItem, VenueMitra } from '@/lib/mitra/data';
import { BadgeStatus, labelJam, jamSelesai } from './bersama';

export interface PropsTabBooking {
  venue: VenueMitra;
  booking: BookingItem[];
  dari: string;
  sampai: string;
}

function sumberLabel(sumber: string): string {
  if (sumber === 'walk_in') return 'Walk-in';
  return 'Online';
}

function waktuWib(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function TabBooking({ venue, booking, dari, sampai }: PropsTabBooking) {
  const hariIni = getWibTodayString();
  const rentang = [
    { id: '7', label: '7 hari terakhir', dari: addDaysToWibDateString(hariIni, -6) },
    { id: '30', label: '30 hari terakhir', dari: addDaysToWibDateString(hariIni, -29) },
    {
      id: 'depan',
      label: '7 hari ke depan',
      dari: hariIni,
      sampai: addDaysToWibDateString(hariIni, 6),
    },
  ];

  const lunas = booking.filter((b) => b.status === 'lunas' || b.status === 'selesai');
  const totalLunas = lunas.reduce((n, b) => n + b.total, 0);

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-ink text-[20px] font-bold">Semua booking</h2>
            <p className="text-muted text-[13px]">
              {formatWibDateLabel(dari).fullLabel} – {formatWibDateLabel(sampai).fullLabel} ·{' '}
              {booking.length} booking · {formatRupiah(totalLunas)} lunas
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {rentang.map((r) => (
              <Link
                key={r.id}
                href={`/mitra?venue=${venue.id}&tab=booking&dari=${r.dari}&sampai=${r.sampai ?? hariIni}`}
                className="rounded-pill border-border-strong text-ink hover:bg-bg inline-flex min-h-[44px] items-center border px-4 text-[13px] font-semibold"
              >
                {r.label}
              </Link>
            ))}
          </div>
        </div>
      </Card>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
          <caption className="sr-only">Daftar booking venue {venue.nama}</caption>
          <thead>
            <tr className="border-border border-b">
              {['Kode', 'Pemesan', 'Jadwal', 'Total', 'Status', 'Sumber', 'Dibuat'].map((h) => (
                <th key={h} scope="col" className="text-muted px-4 py-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {booking.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-muted px-4 py-8 text-center">
                  Belum ada booking pada rentang tanggal ini.
                </td>
              </tr>
            ) : null}
            {booking.map((b) => (
              <tr key={`${b.kode}-${b.tanggal}-${b.jamMulai}`} className="align-top">
                <td className="text-ink px-4 py-3 font-semibold whitespace-nowrap">{b.kode}</td>
                <td className="px-4 py-3">
                  <span className="text-ink block font-semibold">{b.pemesanNama}</span>
                  <span className="text-muted text-[12px]">{b.noWaSamaran}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="text-ink block">{formatWibDateLabel(b.tanggal).fullLabel}</span>
                  <span className="text-muted text-[12px]">
                    {labelJam(b.jamMulai)}–{jamSelesai(b.jamMulai, b.durasiJam)} · {b.courtNama}
                  </span>
                </td>
                <td className="text-ink px-4 py-3 font-semibold whitespace-nowrap">
                  {formatRupiah(b.total)}
                </td>
                <td className="px-4 py-3">
                  <BadgeStatus status={b.status} />
                  {b.checkInPada ? (
                    <span className="text-muted mt-1 block text-[12px]">
                      Check-in {waktuWib(b.checkInPada)}
                    </span>
                  ) : null}
                </td>
                <td className="text-muted px-4 py-3">{sumberLabel(b.sumber)}</td>
                <td className="text-muted px-4 py-3 whitespace-nowrap">{waktuWib(b.dibuatPada)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
