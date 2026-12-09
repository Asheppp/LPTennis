import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { VenueDetailView } from '@/components/venue/venue-detail-view';
import { EMPTY_STATE, getPublicVenueSlugs, getVenueDetailBySlug } from '@/lib/store';

// Sampai data venue pindah ke Supabase (Tahap 2), hanya venue di src/data/ yang punya halaman.
export const dynamicParams = false;

export function generateStaticParams() {
  return getPublicVenueSlugs(EMPTY_STATE).map((slug) => ({ slug }));
}

interface VenuePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: VenuePageProps): Promise<Metadata> {
  const { slug } = await params;
  const venue = getVenueDetailBySlug(EMPTY_STATE, slug, null);
  if (!venue) notFound();
  return {
    title: `${venue.nama} (${venue.kecamatan}) — LP Tennis`,
    description: `Cek foto, fasilitas, jarak, dan jadwal kosong lapangan tenis di ${venue.nama}, ${venue.alamat}.`,
  };
}

export default async function VenueDetailPage({ params }: VenuePageProps) {
  const { slug } = await params;
  const initialVenue = getVenueDetailBySlug(EMPTY_STATE, slug, null);
  if (!initialVenue) notFound();

  return <VenueDetailView slug={slug} initialVenue={initialVenue} />;
}
