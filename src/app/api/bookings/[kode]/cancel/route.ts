import { NextResponse } from 'next/server';
import { BookingError, cancelPendingBooking } from '@/lib/booking';

export async function POST(_request: Request, context: { params: Promise<{ kode: string }> }) {
  try {
    const { kode } = await context.params;
    const cancelled = await cancelPendingBooking(kode);
    return NextResponse.json({ cancelled });
  } catch (error) {
    if (error instanceof BookingError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: 'Gagal membatalkan booking.' }, { status: 500 });
  }
}
