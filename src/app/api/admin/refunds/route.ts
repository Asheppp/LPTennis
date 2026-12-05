import { NextResponse } from 'next/server';
import { refundBookingByAdmin } from '@/lib/admin';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';

export async function POST(request: Request) {
  try {
    await requireRole('admin');
    const body: unknown = await request.json();
    const booking = await refundBookingByAdmin(body);
    return NextResponse.json({ kode: booking.kode, refunded: true });
  } catch (error) {
    return handleMitraApiError(error);
  }
}
