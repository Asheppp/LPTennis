import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function NotFoundPage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main
        id="main-content"
        className="lp-container flex flex-1 items-center justify-center py-16"
      >
        <Card className="max-w-lg p-8 text-center">
          <p className="text-[13px] font-bold tracking-[2px] text-blue-600 uppercase">404</p>
          <h1 className="font-display text-ink mt-2 text-[32px] font-extrabold">
            Halaman tidak ditemukan
          </h1>
          <p className="text-muted mt-2 text-[15px] leading-relaxed">
            Tautan yang kamu buka mungkin sudah dipindahkan atau belum tersedia. Kamu bisa kembali
            ke beranda untuk mencari lapangan tenis di Semarang.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/" className={buttonVariants({ variant: 'primary' })}>
              Kembali ke Beranda
            </Link>
            <Link href="/#daftar-venue" className={buttonVariants({ variant: 'secondary' })}>
              Cari Lapangan
            </Link>
          </div>
        </Card>
      </main>
      <SiteFooter />
    </>
  );
}
