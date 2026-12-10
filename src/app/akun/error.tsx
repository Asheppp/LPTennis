'use client';

import { HalamanGalat } from '@/components/layout/halaman-galat';

export default function GalatAkun({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <HalamanGalat
      error={error}
      retry={retry}
      judul="Akun gagal dimuat"
      kembali={{ href: '/cek-pesanan', label: 'Cek pesanan tanpa akun' }}
    />
  );
}
