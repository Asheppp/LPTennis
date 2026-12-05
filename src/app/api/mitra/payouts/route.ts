import { NextResponse } from 'next/server';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';
import { MitraError, requestVenuePayout } from '@/lib/mitra';

export async function POST(request: Request) {
  try {
    const user = await requireRole('mitra');
    const body = (await request.json()) as { venueId?: string };
    if (!body.venueId) {
      throw new MitraError(400, 'venueId wajib diisi.');
    }
    const payout = await requestVenuePayout(user.id, body.venueId);
    return NextResponse.json({ payout }, { status: 201 });
  } catch (error) {
    return handleMitraApiError(error);
  }
}
