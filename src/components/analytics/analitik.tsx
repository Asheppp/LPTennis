'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import {
  bacaPilihan,
  langgananPilihan,
  simpanPilihan,
  trackHalaman,
  type PilihanAnalitik,
} from '@/lib/analytics/klien';

function dikecualikan(path: string): boolean {
  return (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    path === '/mitra' ||
    path.startsWith('/mitra/')
  );
}

/**
 * Pemberitahuan pencatatan kunjungan (PRD F-18) sekaligus pengirim `page_view`.
 * Sebelum pengunjung memilih, tidak ada event yang dikirim. Halaman `/admin` dan `/mitra`
 * tidak dicatat (PRD-ADMIN §5.2).
 */
export function Analitik() {
  const pathname = usePathname();
  // undefined saat render server: banner baru diputuskan setelah pilihan tersimpan terbaca.
  const pilihan = useSyncExternalStore<PilihanAnalitik | null | undefined>(
    langgananPilihan,
    bacaPilihan,
    () => undefined,
  );

  const diabaikan = pathname ? dikecualikan(pathname) : false;

  useEffect(() => {
    if (pilihan !== 'setuju' || !pathname || diabaikan) return;
    trackHalaman(pathname);
  }, [pathname, pilihan, diabaikan]);

  if (diabaikan || pilihan !== null) return null;

  function pilih(nilai: PilihanAnalitik) {
    simpanPilihan(nilai);
  }

  return (
    <aside
      aria-labelledby="pemberitahuan-analitik-judul"
      className="rounded-card border-border bg-surface shadow-card fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl border p-4 text-[13px] leading-relaxed sm:p-5"
    >
      <h2
        id="pemberitahuan-analitik-judul"
        className="text-ink text-[14px] font-bold sm:text-[15px]"
      >
        Kami mencatat kunjungan secara anonim
      </h2>
      <p className="text-muted mt-1.5">
        Halaman dan venue yang dibuka dicatat untuk statistik, tanpa nama, nomor WhatsApp, atau
        alamat IP. Kamu bisa menolak dan tetap memakai semua fitur.{' '}
        <Link
          href="/kebijakan-privasi"
          className="text-ink font-semibold underline underline-offset-2"
        >
          Kebijakan Privasi
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => pilih('tolak')}>
          Tolak
        </Button>
        <Button onClick={() => pilih('setuju')}>Setuju</Button>
      </div>
    </aside>
  );
}
