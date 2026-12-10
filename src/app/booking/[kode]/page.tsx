import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookingWaView } from '@/components/booking/booking-wa-view';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { ambilBookingPublik, bookingOnlineAktif } from '@/lib/store/booking-wa-server';

/** Halaman setelah booking diajukan (PRD F-20). Data pribadi: selalu segar, tidak diindeks. */
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Konfirmasi booking — LP Tennis',
  robots: { index: false, follow: false },
};

interface Props {
  params: Promise<{ kode: string }>;
  searchParams: Promise<{ t?: string }>;
}

export default async function KonfirmasiBookingPage({ params, searchParams }: Props) {
  const { kode } = await params;
  const { t } = await searchParams;
  if (!bookingOnlineAktif() || !t) notFound();
  const booking = await ambilBookingPublik(decodeURIComponent(kode), t);
  if (!booking) notFound();

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-10 sm:py-12">
        <BookingWaView bookingAwal={booking} token={booking.aksesToken} />
      </main>
      <SiteFooter />
    </>
  );
}
