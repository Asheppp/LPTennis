'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { pasangKatalogServer, type KatalogVenue } from '@/lib/store/katalog';
import { segarkanDemoState } from '@/lib/store/state';

/**
 * Memasang katalog venue dari server (Supabase atau data prototipe) untuk komponen di browser.
 * Dipasang sinkron saat render supaya render server dan hidrasi memakai data yang sama.
 */
export function KatalogProvider({
  katalog,
  children,
}: {
  katalog: KatalogVenue;
  children: ReactNode;
}) {
  pasangKatalogServer(katalog);
  const sebelumnya = useRef<KatalogVenue | null>(null);

  useEffect(() => {
    // Katalog baru setelah revalidasi/refresh: hitung ulang data turunan di semua komponen.
    if (sebelumnya.current && sebelumnya.current !== katalog) segarkanDemoState();
    sebelumnya.current = katalog;
  }, [katalog]);

  return children;
}
