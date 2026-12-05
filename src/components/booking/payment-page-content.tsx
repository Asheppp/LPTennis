'use client';

import { useSearchParams } from 'next/navigation';
import { PaymentPanel } from './payment-panel';

export function PaymentPageContent() {
  const kode = useSearchParams().get('kode') ?? '';
  return <PaymentPanel key={kode} kode={kode} />;
}
