import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TicketPageContent } from '@/components/booking/ticket-page-content';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';

export const metadata: Metadata = {
  title: 'E-Tiket Booking — LP Tennis',
};

/** `/tiket?kode=LPT-XXXXX` (halaman statis, data booking dibaca dari browser). */
export default function TicketPage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-8 sm:py-10">
        <p className="text-muted mb-6 text-[13px] font-medium print:hidden">
          1. Pilih jadwal › 2. Data &amp; bayar ›{' '}
          <span className="text-ink font-semibold">3. E-tiket</span>
        </p>
        <Suspense fallback={null}>
          <TicketPageContent />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
