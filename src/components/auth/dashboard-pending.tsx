'use client';

import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/**
 * Pengganti sementara isi dashboard selama dashboard dipindahkan ke data dummy.
 * Dihapus saat Dashboard Mitra (bagian 4) dan Admin (bagian 5) selesai.
 */
export function DashboardPending({ title, userName }: { title: string; userName: string }) {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-12">
        <Card className="mx-auto max-w-lg p-8 text-center">
          <h1 className="font-display text-ink text-[24px] font-bold">{title}</h1>
          <p className="text-muted mt-2 text-[15px]">
            Halo, <span className="text-ink font-semibold">{userName}</span>. Login berhasil. Isi
            dashboard sedang dipindahkan ke data dummy.
          </p>
          <div className="mt-5 flex justify-center">
            <Link href="/" className={buttonVariants({ variant: 'primary' })}>
              Kembali ke Beranda
            </Link>
          </div>
        </Card>
      </main>
      <SiteFooter />
    </>
  );
}
