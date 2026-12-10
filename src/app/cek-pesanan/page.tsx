import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CekPesanan } from '@/components/booking/cek-pesanan';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';

export const metadata: Metadata = {
  title: 'Cek pesanan — LP Tennis',
  description:
    'Lihat status booking, kirim ulang konfirmasi WhatsApp, buka e-tiket, atau batalkan.',
};

export default function CekPesananPage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-10 sm:py-12">
        <Suspense fallback={<p className="text-muted text-center">Memuat formulir...</p>}>
          <CekPesanan />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
