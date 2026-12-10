import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

/**
 * Akun pemain opsional (PRD F-12): pendaftaran dan login pemain digabung di `/masuk` memakai
 * tautan email (magic link) atau Google tanpa kata sandi.
 */
export default function DaftarPage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-12">
        <div className="mx-auto max-w-lg">
          <Card className="p-6 text-center sm:p-8">
            <h1 className="font-display text-ink text-[28px] font-extrabold">
              Akun pemain bersifat opsional
            </h1>
            <p className="text-muted mt-3 text-[15px]">
              Kamu tetap bisa booking langsung tanpa akun cukup dengan nama dan nomor WhatsApp. Jika
              ingin melihat riwayat booking gabungan dan mengisi data otomatis, masuk saja dengan
              tautan email atau Google — akun dibuat otomatis saat pertama kali masuk.
            </p>
            <p className="text-muted mt-3 text-[14px]">
              Untuk mitra pengelola venue, daftarkan venue lewat{' '}
              <Link href="/daftar-venue" className="font-semibold text-blue-600 hover:underline">
                Daftarkan venue
              </Link>
              .
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/masuk" className={buttonVariants({ variant: 'primary' })}>
                Masuk / buat akun pemain
              </Link>
              <Link href="/cek-pesanan" className={buttonVariants({ variant: 'secondary' })}>
                Cek pesanan tanpa akun
              </Link>
            </div>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
