import { NextResponse } from 'next/server';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';
import { checkInBooking } from '@/lib/mitra';

export async function POST(request: Request) {
  try {
    const user = await requireRole('mitra');
    const body: unknown = await request.json();
    const booking = await checkInBooking(user.id, body);
    return NextResponse.json({ booking });
  } catch (error) {
    return handleMitraApiError(error);
  }
}
