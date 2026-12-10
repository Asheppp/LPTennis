'use client';

import { useState } from 'react';
import { QrImage } from '@/components/booking/qr-image';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DownloadIcon, PrinterIcon } from '@/components/ui/icons';
import { showToast } from '@/components/ui/toast';
import { BadgeStatus } from '@/components/booking/booking-wa-view';
import { LABEL_STATUS, type BookingPublik } from '@/lib/booking-wa';
import { barisDetailTiket, unduhTiketPng } from '@/lib/tiket-png';

/** E-tiket booking lunas (PRD F-11): kode + QR untuk check-in di venue, dapat disimpan PDF atau PNG. */
export function TiketWa({ booking }: { booking: BookingPublik }) {
  const [sedangUnduh, setSedangUnduh] = useState(false);

  async function tanganiUnduhPng() {
    if (sedangUnduh) return;
    setSedangUnduh(true);
    try {
      await unduhTiketPng(booking);
      showToast('E-tiket PNG berhasil diunduh.', 'success');
    } catch {
      showToast('Gagal membuat gambar PNG. Coba cetak PDF.', 'danger');
    } finally {
      setSedangUnduh(false);
    }
  }

  const barisDetail = barisDetailTiket(booking);

  return (
    <div className="mx-auto max-w-md space-y-5 print:max-w-[560px] print:space-y-3">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <h1 className="font-display text-ink text-[26px] font-extrabold">E-tiket</h1>
        <BadgeStatus status={booking.status} />
      </div>

      <Card className="p-6 text-center print:break-inside-avoid print:border-border-strong print:p-5">
        <div className="hidden print:mb-3 print:flex print:items-center print:justify-between print:border-b print:border-border print:pb-2.5">
          <span className="font-display text-ink text-[15px] font-extrabold">
            LP Tennis · E-tiket
          </span>
          <span className="text-success text-[12px] font-bold">
            {LABEL_STATUS[booking.status]}
          </span>
        </div>

        <p className="text-muted text-[13px] font-semibold tracking-wide uppercase">Kode booking</p>
        <p
          className="font-display text-ink mt-1 text-[30px] font-extrabold tracking-[2px] print:text-[24px]"
          data-testid="kode-tiket"
        >
          {booking.kode}
        </p>
        <div className="mt-4 flex justify-center print:mt-2.5">
          <QrImage
            value={booking.kode}
            size={200}
            alt={`Kode QR e-tiket ${booking.kode}`}
            className="print:h-[156px] print:w-[156px]"
          />
        </div>
        <p className="text-muted mt-3 text-[13px] print:mt-2 print:text-[12px]">
          Tunjukkan QR ini ke pengelola saat datang untuk check-in.
        </p>

        <dl className="border-border mt-5 space-y-2 border-t pt-4 text-left text-[14px] print:mt-3.5 print:space-y-1.5 print:pt-3 print:text-[13px]">
          {barisDetail.map(([label, nilai]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-muted shrink-0">{label}</dt>
              <dd className="text-ink text-right font-semibold">{nilai}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {booking.venue.aturan.length > 0 ? (
        <Card className="p-5 print:break-inside-avoid print:border-border-strong print:p-4">
          <h2 className="font-display text-ink text-[17px] font-bold print:text-[14px]">
            Aturan venue
          </h2>
          <ul className="text-ink mt-2 list-disc space-y-1 pl-5 text-[14px] leading-relaxed print:mt-1.5 print:space-y-0.5 print:text-[12px] print:leading-snug">
            {booking.venue.aturan.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 print:hidden">
        <Button
          variant="primary"
          fullWidth
          onClick={tanganiUnduhPng}
          disabled={sedangUnduh}
        >
          <DownloadIcon />
          {sedangUnduh ? 'Menyiapkan PNG...' : 'Unduh PNG'}
        </Button>
        <Button variant="secondary" fullWidth onClick={() => window.print()}>
          <PrinterIcon />
          Cetak / Simpan PDF
        </Button>
      </div>
      <p className="text-muted text-center text-[12px] print:hidden">
        Pilih Simpan sebagai PDF di dialog cetak, atau unduh langsung sebagai gambar PNG.
      </p>
    </div>
  );
}
