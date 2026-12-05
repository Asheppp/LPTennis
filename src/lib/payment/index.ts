import { MockPaymentProvider } from './mock-provider';
import type { PaymentProvider } from './types';
import { XenditProvider } from './xendit-provider';

export function getPaymentProvider(): PaymentProvider {
  const configured = process.env.PAYMENT_PROVIDER?.toLowerCase();
  if (configured === 'xendit') {
    return new XenditProvider();
  }
  return new MockPaymentProvider();
}
