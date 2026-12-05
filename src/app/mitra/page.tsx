import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { MitraDashboardShell } from '@/components/mitra/mitra-dashboard-shell';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { auth } from '@/lib/auth';
import { getMitraDashboardData } from '@/lib/mitra';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Dashboard Mitra — LP Tennis',
};

export default async function MitraDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect('/masuk?callbackUrl=/mitra');
  }

  if (session.user.peran !== 'mitra') {
    return (
      <>
        <SiteHeader mode="solid" />
        <main id="main-content" className="lp-container flex-1 py-12">
          <Card className="mx-auto max-w-lg p-8 text-center">
            <h1 className="font-display text-ink text-[24px] font-bold">Akses Khusus Mitra</h1>
            <p className="text-muted mt-2 text-[15px]">
              Halaman Dashboard Mitra hanya dapat diakses oleh akun dengan peran{' '}
              <code className="text-ink">mitra</code>.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link href="/" className={buttonVariants({ variant: 'primary' })}>
                Kembali ke Beranda
              </Link>
              <Link href="/masuk" className={buttonVariants({ variant: 'secondary' })}>
                Ganti Akun
              </Link>
            </div>
          </Card>
        </main>
        <SiteFooter />
      </>
    );
  }

  const raw = await searchParams;
  const venueId = typeof raw.venueId === 'string' ? raw.venueId : undefined;
  const tanggal = typeof raw.tanggal === 'string' ? raw.tanggal : undefined;

  const data = await getMitraDashboardData(session.user.id, venueId, tanggal);

  return <MitraDashboardShell data={data} userName={session.user.nama} />;
}
