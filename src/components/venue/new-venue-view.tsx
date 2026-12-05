'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getVenueDetailBySlug } from '@/lib/store';
import { useClientNow, useDemoState } from '@/lib/store/hooks';
import { VenueDetailView } from './venue-detail-view';

export function NewVenueView() {
  const slug = useSearchParams().get('slug') ?? '';
  const state = useDemoState();
  const now = useClientNow();
  const venue = now ? getVenueDetailBySlug(state, slug, now) : null;

  if (now && venue) return <VenueDetailView slug={slug} initialVenue={venue} />;

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-12">
        {!now ? (
          <div className="rounded-card-lg bg-slot-booked h-96 animate-pulse" aria-busy="true" />
        ) : (
          <Card className="mx-auto max-w-lg p-8 text-center">
            <h1 className="font-display text-ink text-[24px] font-bold">Venue belum tersedia</h1>
            <p className="text-muted mt-2 text-[15px]">
              Venue ini belum diterbitkan admin, atau datanya tidak ada di browser ini. Venue baru
              dari pengajuan hanya tersimpan di browser tempat demo dijalankan.
            </p>
            <div className="mt-5 flex justify-center">
              <Link href="/" className={buttonVariants({ variant: 'primary' })}>
                Kembali ke beranda
              </Link>
            </div>
          </Card>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
