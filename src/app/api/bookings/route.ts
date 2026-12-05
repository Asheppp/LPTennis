import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { BookingError, createAtomicBooking } from '@/lib/booking';

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Body request harus berupa JSON yang valid.' },
        { status: 400 },
      );
    }
    const result = await createAtomicBooking(body as Parameters<typeof createAtomicBooking>[0]);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: error.issues[0]?.message ?? 'Data booking tidak valid.',
          issues: error.issues,
        },
        { status: 400 },
      );
    }
    if (error instanceof BookingError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    console.error('Error POST /api/bookings:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memproses booking.' },
      { status: 500 },
    );
  }
}
