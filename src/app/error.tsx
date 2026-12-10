'use client';

import { HalamanGalat } from '@/components/layout/halaman-galat';

export default function Galat({ error, retry }: { error: unknown; retry: () => void }) {
  return <HalamanGalat error={error} retry={retry} />;
}
