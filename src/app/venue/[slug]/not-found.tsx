import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function VenueNotFoundPage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main
        id="main-content"
        className="lp-container flex flex-1 items-center justify-center py-16"
      >
        <Card className="max-w-lg p-8 text-center">
          <p className="text-[13px] font-bold tracking-[2px] text-blue-600 uppercase">
            Venue Tidak Ditemukan
          </p>
          <h1 className="font-display text-ink mt-2 text-[28px] font-extrabold">
            Venue belum aktif atau tidak tersedia
          </h1>
          <p className="text-muted mt-2 text-[15px] leading-relaxed">
            Venue yang kamu cari belum terverifikasi sebagai mitra LP Tennis atau alamat URL-nya
            keliru.
          </p>
          <div className="mt-6 flex justify-center">
            <Link href="/#daftar-venue" className={buttonVariants({ variant: 'primary' })}>
              Lihat Semua Venue Semarang
            </Link>
          </div>
        </Card>
      </main>
      <SiteFooter />
    </>
  );
}
