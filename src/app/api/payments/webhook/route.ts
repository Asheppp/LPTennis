import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { BookingError, processPaymentWebhook } from '@/lib/booking';
import { getPaymentProvider } from '@/lib/payment';

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const provider = getPaymentProvider();

    if (!provider.verifyWebhookSignature(request.headers, rawBody)) {
      return NextResponse.json({ error: 'Signature webhook tidak valid.' }, { status: 401 });
    }

    const payload: unknown = JSON.parse(rawBody);
    const event = provider.parseWebhookEvent(payload);
    const result = await processPaymentWebhook(event);

    return NextResponse.json({
      ok: true,
      bookingCode: result.booking.kode,
      status: result.alreadyPaid ? 'lunas' : result.paid ? 'lunas' : 'batal',
    });
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) {
      return NextResponse.json({ error: 'Payload webhook tidak valid.' }, { status: 400 });
    }
    if (error instanceof BookingError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    console.error('Error POST /api/payments/webhook:', error);
    return NextResponse.json({ error: 'Gagal memproses webhook pembayaran.' }, { status: 500 });
  }
}
