'use client';

import { HalamanGalat } from '@/components/layout/halaman-galat';

export default function GalatMitra({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <HalamanGalat
      error={error}
      retry={retry}
      judul="Dashboard Mitra gagal dimuat"
      kembali={{ href: '/mitra', label: 'Muat ulang dashboard' }}
    />
  );
}
