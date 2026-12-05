'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled page error:', error);
  }, [error]);

  return (
    <>
      <SiteHeader mode="solid" />
      <main
        id="main-content"
        className="lp-container flex flex-1 items-center justify-center py-16"
      >
        <Card className="max-w-lg p-8 text-center">
          <p className="text-danger text-[13px] font-bold tracking-[2px] uppercase">
            Terjadi Gangguan
          </p>
          <h1 className="font-display text-ink mt-2 text-[28px] font-extrabold">
            Halaman gagal dimuat
          </h1>
          <p className="text-muted mt-2 text-[15px] leading-relaxed">
            Ada gangguan sementara saat memuat data. Silakan muat ulang atau kembali ke beranda.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button type="button" variant="primary" onClick={() => reset()}>
              Coba Lagi
            </Button>
            <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
              Kembali ke Beranda
            </Link>
          </div>
        </Card>
      </main>
      <SiteFooter />
    </>
  );
}
