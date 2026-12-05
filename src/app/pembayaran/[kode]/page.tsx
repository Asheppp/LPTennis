import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PaymentPanel } from '@/components/booking/payment-panel';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { getBookingDetailByCode } from '@/lib/booking';
import { dbDateToWibDateString, formatWibDateLabel } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pembayaran Booking — LP Tennis',
};

export default async function PaymentPage({ params }: { params: Promise<{ kode: string }> }) {
  const { kode } = await params;
  const booking = await getBookingDetailByCode(kode);

  if (!booking) {
    notFound();
  }

  const dateStr = dbDateToWibDateString(booking.tanggal);
  const dateLabel = formatWibDateLabel(dateStr).fullLabel;
  const providerMode = process.env.PAYMENT_PROVIDER?.toLowerCase() === 'xendit' ? 'xendit' : 'mock';

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-8 sm:py-10">
        <p className="text-muted mb-6 text-[13px] font-medium">
          1. Pilih jadwal › <span className="text-ink font-semibold">2. Data &amp; bayar</span> › 3.
          E-tiket
        </p>

        <PaymentPanel
          kode={booking.kode}
          status={booking.status}
          venueName={booking.venue.nama}
          venueSlug={booking.venue.slug}
          courtName={booking.court.nama}
          dateLabel={dateLabel}
          hours={booking.slots.map((s) => s.jam)}
          addons={booking.addons.map((a) => ({
            nama: a.addon.nama,
            qty: a.qty,
            hargaSatuan: a.hargaSatuan,
          }))}
          total={booking.total}
          metode={booking.payment?.metode ?? 'qris'}
          gatewayRef={booking.payment?.gatewayRef ?? '-'}
          dikunciSampaiIso={booking.dikunciSampai ? booking.dikunciSampai.toISOString() : null}
          providerMode={providerMode}
        />
      </main>
      <SiteFooter />
    </>
  );
}
