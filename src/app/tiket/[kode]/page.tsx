import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CheckIcon, MapPinIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { getBookingDetailByCode } from '@/lib/booking';
import { formatJam, formatRupiah } from '@/lib/format';
import { dbDateToWibDateString, formatWibDateLabel } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'E-Tiket Booking — LP Tennis',
};

export default async function TicketPage({ params }: { params: Promise<{ kode: string }> }) {
  const { kode } = await params;
  const booking = await getBookingDetailByCode(kode);

  if (!booking) {
    notFound();
  }

  const dateStr = dbDateToWibDateString(booking.tanggal);
  const dateLabel = formatWibDateLabel(dateStr).fullLabel;
  const hoursText = booking.slots.map((s) => formatJam(s.jam)).join(', ');

  const qrDataUrl = await QRCode.toDataURL(
    JSON.stringify({
      kode: booking.kode,
      venue: booking.venue.slug,
      tanggal: dateStr,
    }),
    {
      width: 240,
      margin: 2,
    },
  );

  const isPaid = booking.status === 'lunas' || booking.status === 'selesai';

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-8 sm:py-10">
        <p className="text-muted mb-6 text-[13px] font-medium">
          1. Pilih jadwal › 2. Data &amp; bayar ›{' '}
          <span className="text-ink font-semibold">3. E-tiket</span>
        </p>

        <div className="mx-auto max-w-2xl">
          <Card className="overflow-hidden">
            <div className="dark-surface bg-navy-900 text-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold tracking-[1.5px] text-sky-300 uppercase">
                    E-Tiket LP Tennis
                  </p>
                  <h1 className="font-display text-surface mt-1 text-[28px] font-extrabold">
                    {booking.kode}
                  </h1>
                </div>
                <span className="rounded-pill text-navy-900 inline-flex items-center gap-1.5 bg-sky-300 px-3.5 py-1.5 text-[13px] font-bold">
                  <CheckIcon className="h-4 w-4" />
                  {booking.checkedInAt
                    ? 'Sudah Check-in'
                    : isPaid
                      ? 'Lunas · Siap Main'
                      : booking.status === 'menunggu_bayar'
                        ? 'Menunggu Pembayaran'
                        : 'Dibatalkan'}
                </span>
              </div>
            </div>

            <div className="grid gap-6 p-6 sm:grid-cols-[200px_1fr] sm:items-center">
              <div className="rounded-card-sm border-border bg-bg flex flex-col items-center border p-3">
                {isPaid ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={qrDataUrl}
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
                    QR aktif setelah pembayaran lunas.
                  </p>
                )}
              </div>

              <dl className="space-y-2.5 text-[14px]">
                <div>
                  <dt className="text-muted text-[12px] font-medium">Venue</dt>
                  <dd className="font-display text-ink text-[18px] font-bold">
                    {booking.venue.nama}
                  </dd>
                  <dd className="text-muted mt-0.5 flex items-center gap-1 text-[13px]">
                    <MapPinIcon className="h-3.5 w-3.5 text-blue-600" />
                    {booking.venue.alamat}
                  </dd>
                </div>

                <div className="border-border grid grid-cols-2 gap-3 border-t pt-3">
                  <div>
                    <dt className="text-muted text-[12px]">Lapangan</dt>
                    <dd className="text-ink font-semibold">{booking.court.nama}</dd>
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
                    <dd className="text-ink font-semibold">{hoursText} WIB</dd>
                  </div>
                </div>

                {booking.addons.length > 0 ? (
                  <div className="border-border border-t pt-3">
                    <dt className="text-muted text-[12px]">Tambahan</dt>
                    <dd className="mt-1 space-y-1">
                      {booking.addons.map((a) => (
                        <div key={a.addonId} className="flex justify-between text-[13px]">
                          <span>
                            {a.addon.nama} × {a.qty}
                          </span>
                          <span className="font-semibold">
                            {formatRupiah(a.hargaSatuan * a.qty)}
                          </span>
                        </div>
                      ))}
                    </dd>
                  </div>
                ) : null}

                <div className="border-border flex items-baseline justify-between border-t pt-3">
                  <dt className="text-muted font-semibold">Total dibayar</dt>
                  <dd className="font-display text-ink text-[22px] font-extrabold">
                    {formatRupiah(booking.total)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="border-border bg-bg flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4">
              <span className="text-muted inline-flex items-center gap-1.5 text-[13px]">
                <ShieldCheckIcon className="h-4 w-4 text-blue-600" />
                Salinan tiket dikirim ke WhatsApp {booking.pemesanNoWa}
              </span>
              <div className="flex flex-wrap gap-2">
                {!isPaid && booking.status === 'menunggu_bayar' ? (
                  <Link
                    href={`/pembayaran/${booking.kode}`}
                    className={buttonVariants({ variant: 'primary' })}
                  >
                    Lanjutkan Pembayaran
                  </Link>
                ) : null}
                <Link
                  href={`/venue/${booking.venue.slug}`}
                  className={buttonVariants({ variant: 'secondary' })}
                >
                  Kembali ke Venue
                </Link>
              </div>
            </div>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
