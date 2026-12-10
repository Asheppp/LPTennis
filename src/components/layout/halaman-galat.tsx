'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/**
 * Isi halaman error (`error.tsx`). Pesan asli tidak ditampilkan: di produksi Next hanya
 * mengirim `digest`, yang ditampilkan sebagai kode laporan agar cocok dengan log server.
 */
export function KartuGalat({
  error,
  retry,
  judul = 'Halaman gagal dimuat',
  kembali = { href: '/', label: 'Kembali ke Beranda' },
}: {
  error: unknown;
  retry: () => void;
  judul?: string;
  kembali?: { href: string; label: string };
}) {
  useEffect(() => {
    console.error('Galat halaman:', error);
  }, [error]);
  const digest =
    error && typeof error === 'object' && 'digest' in error && typeof error.digest === 'string'
      ? error.digest
      : null;

  return (
    <Card className="max-w-lg p-8 text-center">
      <p className="text-danger text-[13px] font-bold tracking-[2px] uppercase">Terjadi gangguan</p>
      <h1 className="font-display text-ink mt-2 text-[28px] font-extrabold">{judul}</h1>
      <p className="text-muted mt-2 text-[15px] leading-relaxed">
        Ada gangguan sementara saat memuat data. Coba lagi, atau kembali sebentar lagi.
      </p>
      {digest ? <p className="text-muted mt-2 text-[12px]">Kode laporan: {digest}</p> : null}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button type="button" variant="primary" onClick={() => retry()}>
          Coba lagi
        </Button>
        <Link href={kembali.href} className={buttonVariants({ variant: 'secondary' })}>
          {kembali.label}
        </Link>
      </div>
    </Card>
  );
}

/** Halaman error lengkap dengan header dan footer situs publik. */
export function HalamanGalat(props: Parameters<typeof KartuGalat>[0]) {
  return (
    <>
      <SiteHeader mode="solid" />
      <main
        id="main-content"
        className="lp-container flex flex-1 items-center justify-center py-16"
      >
        <KartuGalat {...props} />
      </main>
      <SiteFooter />
    </>
  );
}
