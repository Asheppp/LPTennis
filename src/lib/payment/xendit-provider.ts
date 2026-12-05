import { z } from 'zod';
import type {
  CreateChargeInput,
  CreateChargeResult,
  ParsedWebhookEvent,
  PaymentProvider,
} from './types';

const xenditWebhookSchema = z.object({
  id: z.string().min(1),
  external_id: z.string().min(1),
  status: z.enum(['PAID', 'SETTLED', 'EXPIRED', 'FAILED']),
  paid_at: z.string().optional(),
});

/**
 * Xendit sandbox provider (Invoices API v2) untuk QRIS, e-wallet, dan Virtual Account.
 */
export class XenditProvider implements PaymentProvider {
  readonly name = 'xendit' as const;

  async createCharge(input: CreateChargeInput): Promise<CreateChargeResult> {
    const secretKey = process.env.XENDIT_SECRET_KEY;
    if (!secretKey) {
      throw new Error('XENDIT_SECRET_KEY belum diatur di environment.');
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
    const paymentMethodMap: Record<CreateChargeInput['method'], string[]> = {
      qris: ['QRIS'],
      ewallet: ['OVO', 'DANA', 'SHOPEEPAY', 'LINKAJA'],
      va: ['BCA', 'BNI', 'BRI', 'MANDIRI', 'PERMATA'],
    };

    const durationSeconds = Math.max(
      60,
      Math.floor((input.expiresAt.getTime() - Date.now()) / 1000),
    );

    const authHeader = `Basic ${Buffer.from(`${secretKey}:`).toString('base64')}`;
    const response = await fetch('https://api.xendit.co/v2/invoices', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        external_id: input.bookingCode,
        amount: input.amount,
        currency: 'IDR',
        invoice_duration: durationSeconds,
        description: `Booking LP Tennis ${input.bookingCode}`,
        customer: {
          given_names: input.customerName,
          mobile_number: input.customerWa,
          ...(input.customerEmail ? { email: input.customerEmail } : {}),
        },
        payment_methods: paymentMethodMap[input.method],
        success_redirect_url: `${appUrl}/tiket/${input.bookingCode}`,
        failure_redirect_url: `${appUrl}/pembayaran/${input.bookingCode}`,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gagal membuat invoice Xendit sandbox: ${response.status} ${errorText}`);
    }

    const data = (await response.json()) as { id: string; invoice_url: string };
    return {
      providerName: 'xendit',
      gatewayRef: data.id,
      paymentUrl: data.invoice_url,
      instructions: 'Selesaikan pembayaran di halaman Xendit Sandbox.',
    };
  }

  verifyWebhookSignature(headers: Headers): boolean {
    const expectedToken = process.env.XENDIT_WEBHOOK_TOKEN;
    if (!expectedToken) {
      return false;
    }
    return headers.get('x-callback-token') === expectedToken;
  }

  parseWebhookEvent(payload: unknown): ParsedWebhookEvent {
    const parsed = xenditWebhookSchema.parse(payload);
    const mappedStatus =
      parsed.status === 'PAID' || parsed.status === 'SETTLED'
        ? 'PAID'
        : parsed.status === 'EXPIRED'
          ? 'EXPIRED'
          : 'FAILED';

    return {
      gatewayRef: parsed.id,
      bookingCode: parsed.external_id,
      status: mappedStatus,
      paidAt: parsed.paid_at ? new Date(parsed.paid_at) : new Date(),
    };
  }
}
