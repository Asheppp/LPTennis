import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Card } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';

/**
 * Akun pemain opsional (F-12) baru dibuat di Tahap 7. Sampai itu, pemain memesan tanpa akun
 * dan memeriksa booking lewat Cek pesanan.
 */
export default function DaftarPage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-12">
        <div className="mx-auto max-w-lg">
          <Card className="p-6 text-center sm:p-8">
            <h1 className="font-display text-ink text-[28px] font-extrabold">
              Belum perlu akun untuk booking
            </h1>
            <p className="text-muted mt-3 text-[15px]">
              Pemain memesan langsung dari halaman venue dengan nama dan nomor WhatsApp. Status
              booking, e-tiket, dan pembatalan bisa dibuka kapan saja lewat Cek pesanan.
            </p>
            <p className="text-muted mt-3 text-[14px]">
              Akun pemain (riwayat booking otomatis) menyusul setelah peluncuran. Untuk mitra
              pengelola venue, akun dibuatkan admin LP Tennis.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/cek-pesanan" className={buttonVariants({ variant: 'primary' })}>
                Cek pesanan
              </Link>
              <Link href="/masuk" className={buttonVariants({ variant: 'secondary' })}>
                Masuk mitra / admin
              </Link>
            </div>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
