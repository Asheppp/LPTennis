'use client';

import { QrImage } from '@/components/booking/qr-image';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BadgeStatus } from '@/components/booking/booking-wa-view';
import { formatRentangJam, type BookingPublik } from '@/lib/booking-wa';
import { formatRupiah } from '@/lib/format';

function tanggalPanjang(tanggal: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${tanggal}T00:00:00Z`));
}

/** E-tiket booking lunas (PRD F-11): kode + QR untuk check-in di venue. */
export function TiketWa({ booking }: { booking: BookingPublik }) {
  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <h1 className="font-display text-ink text-[26px] font-extrabold">E-tiket</h1>
        <BadgeStatus status={booking.status} />
      </div>

      <Card className="p-6 text-center">
        <p className="text-muted text-[13px] font-semibold tracking-wide uppercase">Kode booking</p>
        <p
          className="font-display text-ink mt-1 text-[30px] font-extrabold tracking-[2px]"
          data-testid="kode-tiket"
        >
          {booking.kode}
        </p>
        <div className="mt-4 flex justify-center">
          <QrImage value={booking.kode} size={200} alt={`Kode QR e-tiket ${booking.kode}`} />
        </div>
        <p className="text-muted mt-3 text-[13px]">
          Tunjukkan QR ini ke pengelola saat datang untuk check-in.
        </p>

        <dl className="border-border mt-5 space-y-2 border-t pt-4 text-left text-[14px]">
          {[
            ['Nama', booking.pemesan.nama ?? '-'],
            ['Venue', `${booking.venue.nama}, ${booking.venue.kecamatan}`],
            ['Alamat', booking.venue.alamat],
            ['Lapangan', booking.lapangan.nama],
            ['Tanggal', tanggalPanjang(booking.tanggal)],
            [
              'Jam',
              `${formatRentangJam(booking.jamMulai, booking.durasiJam)} WIB (${booking.durasiJam} jam)`,
            ],
            [
              'Tambahan',
              booking.tambahan.length > 0
                ? booking.tambahan.map((t) => `${t.nama} ×${t.qty}`).join(', ')
                : '-',
            ],
            ['Total', formatRupiah(booking.total)],
          ].map(([label, nilai]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-muted shrink-0">{label}</dt>
              <dd className="text-ink text-right font-semibold">{nilai}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {booking.venue.aturan.length > 0 ? (
        <Card className="p-5">
          <h2 className="font-display text-ink text-[17px] font-bold">Aturan venue</h2>
          <ul className="text-ink mt-2 list-disc space-y-1 pl-5 text-[14px] leading-relaxed">
            {booking.venue.aturan.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Button variant="secondary" fullWidth onClick={() => window.print()} className="print:hidden">
        Cetak e-tiket
      </Button>
    </div>
  );
}
