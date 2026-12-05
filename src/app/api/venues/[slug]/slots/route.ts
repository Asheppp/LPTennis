import { NextResponse } from 'next/server';
import { releaseExpiredSlotLocks } from '@/lib/booking';
import { getVenueDetailBySlug } from '@/lib/venues';

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  await releaseExpiredSlotLocks();

  const venue = await getVenueDetailBySlug(slug);
  if (!venue) {
    return NextResponse.json({ error: 'Venue tidak ditemukan.' }, { status: 404 });
  }

  return NextResponse.json({
    scheduleDays: venue.scheduleDays,
    updatedAt: new Date().toISOString(),
  });
}
