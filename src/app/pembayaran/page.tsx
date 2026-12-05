import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PaymentPageContent } from '@/components/booking/payment-page-content';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';

export const metadata: Metadata = {
  title: 'Pembayaran Booking — LP Tennis',
};

/** `/pembayaran?kode=LPT-XXXXX` (halaman statis, data booking dibaca dari browser). */
export default function PaymentPage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-8 sm:py-10">
        <p className="text-muted mb-6 text-[13px] font-medium">
          1. Pilih jadwal › <span className="text-ink font-semibold">2. Data &amp; bayar</span> › 3.
          E-tiket
        </p>
        <Suspense fallback={null}>
          <PaymentPageContent />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
