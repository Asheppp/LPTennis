'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Menyegarkan data server tiap `detik` selama tab terlihat (antrian konfirmasi admin).
 * Tidak berjalan saat tab disembunyikan supaya tidak membebani database.
 */
export function SegarkanOtomatis({ detik = 30 }: { detik?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, detik * 1000);
    const saatTerlihat = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    document.addEventListener('visibilitychange', saatTerlihat);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', saatTerlihat);
    };
  }, [router, detik]);
  return null;
}
