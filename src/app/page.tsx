import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function HomePage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="flex-1">
        <section className="dark-surface bg-navy-900 text-surface py-16">
          <div className="lp-container">
            <p className="text-muted-dark text-[13px] font-semibold tracking-[2px] uppercase">
              Kota Semarang · Tahap 0 Fondasi
            </p>
            <h1 className="font-display mt-3 max-w-2xl text-[36px] leading-none font-extrabold md:text-[48px]">
              Booking lapangan tenis di Semarang tanpa perlu chat admin.
            </h1>
            <p className="text-muted-dark mt-4 max-w-xl text-[16px] leading-relaxed">
              Fondasi sistem desain, tipografi, logo, layout, dan komponen dasar LP Tennis sudah
              aktif. Lanjutkan ke tahap berikutnya untuk model data dan fitur booking.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/styleguide"
                className={buttonVariants({ variant: 'primary', surface: 'dark' })}
              >
                Buka Styleguide Komponen
              </Link>
            </div>
          </div>
        </section>

        <section className="lp-container py-12">
          <Card className="p-6">
            <h2 className="font-display text-ink text-[20px] font-bold">Status Implementasi</h2>
            <p className="text-muted mt-2 text-[15px]">
              Halaman beranda penuh, daftar venue, halaman detail venue, booking atomik, dashboard
              mitra, admin, dan hero Timed Cards Opening akan dibangun bertahap sesuai rencana di
              <code className="text-ink mx-1">docs/PRD.md</code> dan{' '}
              <code className="text-ink">docs/DESIGN.md</code>.
            </p>
          </Card>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
