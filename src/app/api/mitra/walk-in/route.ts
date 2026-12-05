import { NextResponse } from 'next/server';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';
import { createWalkInBooking } from '@/lib/mitra';

export async function POST(request: Request) {
  try {
    const user = await requireRole('mitra');
    const body: unknown = await request.json();
    const booking = await createWalkInBooking(user.id, body);
    return NextResponse.json({ booking }, { status: 201 });
  } catch (error) {
    return handleMitraApiError(error);
  }
}
