'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useQrDataUrl } from '@/components/booking/qr-image';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CheckIcon, MapPinIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { showToast } from '@/components/ui/toast';
import { formatJam, formatRupiah } from '@/lib/format';
import { findBooking, venueHref } from '@/lib/store';
import { bookingStatusLabel, describeBooking, paymentMethodLabel } from '@/lib/store/booking';
import { useClientNow, useDemoState } from '@/lib/store/hooks';
import { formatWibDateLabel } from '@/lib/timezone';

export function TicketView({ kode }: { kode: string }) {
  const state = useDemoState();
  const now = useClientNow();

  const view = useMemo(() => {
    if (!now) return null;
    const booking = findBooking(state, kode, now);
    return booking ? describeBooking(state, booking, now) : null;
  }, [state, kode, now]);

  const qrPayload = view
    ? JSON.stringify({
        kode: view.booking.kode,
        venue: view.venueSlug,
        tanggal: view.booking.tanggal,
      })
    : '';
  const qrUrl = useQrDataUrl(qrPayload || 'LPTENNIS', 220);

  if (!now) {
    return (
      <div
        className="rounded-card-lg bg-slot-booked mx-auto h-[460px] max-w-2xl animate-pulse"
        aria-busy="true"
        aria-label="Memuat e-tiket"
      />
    );
  }

  if (!view) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <h1 className="font-display text-ink text-[24px] font-bold">E-tiket tidak ditemukan</h1>
        <p className="text-muted mt-2 text-[15px]">
          Kode <span className="text-ink font-semibold">{kode || '-'}</span> tidak ada di data demo
          browser ini.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/akun/booking" className={buttonVariants({ variant: 'secondary' })}>
            Booking Saya
          </Link>
          <Link href="/" className={buttonVariants({ variant: 'primary' })}>
            Cari lapangan
          </Link>
        </div>
      </Card>
    );
  }

  const { booking, status } = view;
  const isPaid = status === 'lunas' || status === 'selesai';
  const dateLabel = formatWibDateLabel(booking.tanggal).fullLabel;
  const hoursText = view.hours.map((h) => formatJam(h)).join(', ');
  const statusText =
    isPaid && !booking.checkedInAt
      ? 'Lunas · Siap main'
      : bookingStatusLabel(status, Boolean(booking.checkedInAt));

  return (
    <div className="mx-auto max-w-2xl">
      <Card className="overflow-hidden print:border-0">
        <div className="dark-surface bg-navy-900 text-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold tracking-[1.5px] text-sky-300 uppercase">
                E-Tiket LP Tennis
              </p>
              <h1 className="font-display text-surface mt-1 text-[28px] font-extrabold tracking-wide">
                {booking.kode}
              </h1>
            </div>
            <span className="rounded-pill text-navy-900 inline-flex items-center gap-1.5 bg-sky-300 px-3.5 py-1.5 text-[13px] font-bold">
              {isPaid ? <CheckIcon className="h-4 w-4" /> : null}
              {statusText}
            </span>
          </div>
        </div>

        <div className="grid gap-6 p-5 sm:grid-cols-[200px_1fr] sm:items-center sm:p-6">
          <div className="rounded-card-sm border-border bg-bg flex flex-col items-center border p-3">
            {isPaid && qrUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrUrl}
                  alt={`Kode QR e-tiket ${booking.kode}`}
                  width={180}
                  height={180}
                  className="rounded-control bg-surface p-1"
                />
                <p className="text-muted mt-2 text-center text-[12px] font-medium">
                  Tunjukkan QR ini ke petugas venue
                </p>
              </>
            ) : (
              <p className="text-muted py-12 text-center text-[13px] font-medium">
                {status === 'batal'
                  ? 'Booking dibatalkan, QR tidak berlaku.'
                  : 'QR aktif setelah pembayaran lunas.'}
              </p>
            )}
          </div>

          <dl className="space-y-2.5 text-[14px]">
            <div>
              <dt className="text-muted text-[12px] font-medium">Venue</dt>
              <dd className="font-display text-ink text-[18px] font-bold">{view.venueNama}</dd>
              {view.venueAlamat ? (
                <dd className="text-muted mt-0.5 flex items-start gap-1 text-[13px]">
                  <MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                  {view.venueAlamat}
                </dd>
              ) : null}
            </div>

            <div className="border-border grid grid-cols-2 gap-3 border-t pt-3">
              <div>
                <dt className="text-muted text-[12px]">Lapangan</dt>
                <dd className="text-ink font-semibold">{view.courtNama}</dd>
              </div>
              <div>
                <dt className="text-muted text-[12px]">Pemesan</dt>
                <dd className="text-ink font-semibold">{booking.pemesanNama}</dd>
              </div>
              <div>
                <dt className="text-muted text-[12px]">Tanggal</dt>
                <dd className="text-ink font-semibold">{dateLabel}</dd>
              </div>
              <div>
                <dt className="text-muted text-[12px]">Jam (WIB)</dt>
                <dd className="text-ink font-semibold">{hoursText}</dd>
              </div>
            </div>

            {booking.addons.length > 0 ? (
              <div className="border-border border-t pt-3">
                <dt className="text-muted text-[12px]">Tambahan</dt>
                <dd className="mt-1 space-y-1">
                  {booking.addons.map((a) => (
                    <div key={a.addonId} className="flex justify-between text-[13px]">
                      <span>
                        {a.nama} × {a.qty}
                      </span>
                      <span className="font-semibold">{formatRupiah(a.hargaSatuan * a.qty)}</span>
                    </div>
                  ))}
                </dd>
              </div>
            ) : null}

            <div className="border-border flex items-baseline justify-between border-t pt-3">
              <dt className="text-muted font-semibold">
                {isPaid ? `Dibayar · ${paymentMethodLabel(booking.metodeBayar)}` : 'Total'}
              </dt>
              <dd className="font-display text-ink text-[22px] font-extrabold">
                {formatRupiah(booking.total)}
              </dd>
            </div>
            {booking.refundPada ? (
              <p className="text-muted text-[12px]">Refund penuh diproses (simulasi).</p>
            ) : null}
          </dl>
        </div>

        <div className="border-border bg-bg flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4 sm:px-6">
          <span className="text-muted inline-flex items-center gap-1.5 text-[13px]">
            <ShieldCheckIcon className="h-4 w-4 text-blue-600" />
            Salinan dikirim ke WhatsApp {booking.pemesanNoWa} (simulasi)
          </span>
          <div className="flex flex-wrap gap-2 print:hidden">
            {status === 'menunggu_bayar' ? (
              <Link
                href={`/pembayaran?kode=${encodeURIComponent(booking.kode)}`}
                className={buttonVariants({ variant: 'primary' })}
              >
                Lanjutkan pembayaran
              </Link>
            ) : null}
            {isPaid && qrUrl ? (
              <>
                <a
                  href={qrUrl}
                  download={`e-tiket-${booking.kode}.png`}
                  className={buttonVariants({ variant: 'secondary' })}
                >
                  Unduh QR
                </a>
                <Button type="button" variant="secondary" onClick={() => window.print()}>
                  Cetak
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => showToast('E-tiket dikirim ulang ke WhatsApp (simulasi)')}
                >
                  Kirim ulang
                </Button>
              </>
            ) : null}
          </div>
        </div>
      </Card>

      <div className="mt-5 flex flex-wrap justify-center gap-3 print:hidden">
        <Link href="/akun/booking" className={buttonVariants({ variant: 'secondary' })}>
          Booking Saya
        </Link>
        <Link href={venueHref(view.venueSlug)} className={buttonVariants({ variant: 'ghost' })}>
          Kembali ke venue
        </Link>
      </div>
    </div>
  );
}
