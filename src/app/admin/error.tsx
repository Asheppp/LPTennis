'use client';

import { KartuGalat } from '@/components/layout/halaman-galat';

/** Dirender di dalam AdminShell (layout tetap tampil), jadi menu tetap bisa dipakai. */
export default function GalatAdmin({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="main-content" className="flex justify-center px-4 py-16">
      <KartuGalat
        error={error}
        retry={retry}
        judul="Halaman admin gagal dimuat"
        kembali={{ href: '/admin', label: 'Kembali ke Ringkasan' }}
      />
    </main>
  );
}
