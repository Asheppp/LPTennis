'use client';

import { useSearchParams } from 'next/navigation';
import { TicketView } from './ticket-view';

export function TicketPageContent() {
  const kode = useSearchParams().get('kode') ?? '';
  return <TicketView kode={kode} />;
}
