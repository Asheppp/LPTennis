import type { Metadata } from 'next';
import { Suspense } from 'react';
import { NewVenueView } from '@/components/venue/new-venue-view';

export const metadata: Metadata = {
  title: 'Venue baru — LP Tennis',
};

/**
 * `/venue/baru?slug=...`: halaman venue hasil pengajuan yang disetujui admin. Venue ini dibuat di
 * browser (mode demo), jadi tidak punya halaman statis sendiri.
 */
export default function NewVenuePage() {
  return (
    <Suspense fallback={null}>
      <NewVenueView />
    </Suspense>
  );
}
