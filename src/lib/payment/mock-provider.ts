import { z } from 'zod';
import { formatRupiah } from '@/lib/format';
import type {
  CreateChargeInput,
  CreateChargeResult,
  ParsedWebhookEvent,
  PaymentProvider,
} from './types';

const mockWebhookSchema = z.object({
  gatewayRef: z.string().min(1),
  bookingCode: z.string().min(1),
  status: z.enum(['PAID', 'EXPIRED', 'FAILED']),
});

/**
 * Payment provider untuk development dan pengujian lokal.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock' as const;

  async createCharge(input: CreateChargeInput): Promise<CreateChargeResult> {
    const gatewayRef = `MOCK-${input.bookingCode}-${Date.now()}`;
    const methodInstructions: Record<CreateChargeInput['method'], string> = {
      qris: `Scan kode QRIS mock untuk pembayaran ${formatRupiah(input.amount)}.`,
      ewallet: `Konfirmasi pembayaran e-wallet sebesar ${formatRupiah(input.amount)}.`,
      va: `Transfer ke Virtual Account 8800${input.bookingCode
        .replace(/[^0-9]/g, '')
        .padStart(8, '0')
        .slice(-8)} sebesar ${formatRupiah(input.amount)}.`,
    };

    return {
      providerName: 'mock',
      gatewayRef,
      paymentUrl: `/pembayaran/${input.bookingCode}`,
      instructions: methodInstructions[input.method],
    };
  }

  verifyWebhookSignature(headers: Headers): boolean {
    const expectedToken = process.env.MOCK_WEBHOOK_TOKEN;
    if (!expectedToken) {
      return true;
    }
    return headers.get('x-mock-token') === expectedToken;
  }

  parseWebhookEvent(payload: unknown): ParsedWebhookEvent {
    const parsed = mockWebhookSchema.parse(payload);
    return {
      gatewayRef: parsed.gatewayRef,
      bookingCode: parsed.bookingCode,
      status: parsed.status,
      paidAt: parsed.status === 'PAID' ? new Date() : undefined,
    };
  }
}
