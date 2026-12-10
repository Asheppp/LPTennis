import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { TiketWa } from '@/components/booking/tiket-wa';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { bookingLunas } from '@/lib/booking-wa';
import { ambilBookingPublik, bookingOnlineAktif } from '@/lib/store/booking-wa-server';

/** E-tiket hanya untuk booking lunas/selesai; selain itu ke halaman konfirmasi. */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'E-tiket — LP Tennis',
  robots: { index: false, follow: false },
};

interface Props {
  params: Promise<{ kode: string }>;
  searchParams: Promise<{ t?: string }>;
}

export default async function TiketPage({ params, searchParams }: Props) {
  const { kode } = await params;
  const { t } = await searchParams;
  if (!bookingOnlineAktif() || !t) notFound();
  const booking = await ambilBookingPublik(decodeURIComponent(kode), t);
  if (!booking) notFound();
  if (!bookingLunas(booking.status)) {
    redirect(`/booking/${booking.kode}?t=${encodeURIComponent(booking.aksesToken)}`);
  }

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-10 sm:py-12 print:p-0">
        <TiketWa booking={booking} />
      </main>
      <SiteFooter />
    </>
  );
}
