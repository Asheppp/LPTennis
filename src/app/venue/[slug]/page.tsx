import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { VenueDetailView } from '@/components/venue/venue-detail-view';
import { EMPTY_STATE, getPublicVenueSlugs, getVenueDetailBySlug } from '@/lib/store';
import { muatKatalogVenue } from '@/lib/store/katalog-server';

/**
 * Halaman venue dirender di server dari katalog (Supabase atau data prototipe) dan diperbarui
 * paling lambat setiap 60 detik. Venue yang baru diterbitkan admin dirender saat pertama dibuka.
 */
export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  await muatKatalogVenue();
  return getPublicVenueSlugs(EMPTY_STATE).map((slug) => ({ slug }));
}

interface VenuePageProps {
  params: Promise<{ slug: string }>;
}

async function detailVenue(slug: string) {
  await muatKatalogVenue();
  return getVenueDetailBySlug(EMPTY_STATE, slug, null);
}

export async function generateMetadata({ params }: VenuePageProps): Promise<Metadata> {
  const { slug } = await params;
  const venue = await detailVenue(slug);
  if (!venue) notFound();
  return {
    title: `${venue.nama} (${venue.kecamatan}) — LP Tennis`,
    description: `Cek foto, fasilitas, jarak, dan jadwal kosong lapangan tenis di ${venue.nama}, ${venue.alamat}.`,
  };
}

export default async function VenueDetailPage({ params }: VenuePageProps) {
  const { slug } = await params;
  const initialVenue = await detailVenue(slug);
  if (!initialVenue) notFound();

  return <VenueDetailView slug={slug} initialVenue={initialVenue} />;
}
