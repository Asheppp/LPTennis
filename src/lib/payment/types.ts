import type { PaymentMethod } from '@prisma/client';

export type OnlinePaymentMethod = Exclude<PaymentMethod, 'tunai'>;

export interface CreateChargeInput {
  bookingId: string;
  bookingCode: string;
  amount: number;
  method: OnlinePaymentMethod;
  customerName: string;
  customerWa: string;
  customerEmail?: string | null;
  expiresAt: Date;
}

export interface CreateChargeResult {
  providerName: 'mock' | 'xendit';
  gatewayRef: string;
  paymentUrl: string;
  instructions: string;
}

export type WebhookPaymentStatus = 'PAID' | 'EXPIRED' | 'FAILED';

export interface ParsedWebhookEvent {
  gatewayRef: string;
  bookingCode: string;
  status: WebhookPaymentStatus;
  paidAt?: Date;
}

export interface PaymentProvider {
  readonly name: 'mock' | 'xendit';
  createCharge(input: CreateChargeInput): Promise<CreateChargeResult>;
  verifyWebhookSignature(headers: Headers, rawBody: string): boolean;
  parseWebhookEvent(payload: unknown): ParsedWebhookEvent;
}
