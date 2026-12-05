import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminDashboardShell } from '@/components/admin/admin-dashboard-shell';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getAdminDashboardData } from '@/lib/admin';
import { auth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Dashboard Admin — LP Tennis',
};

export default async function AdminDashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect('/masuk?callbackUrl=/admin');
  }

  if (session.user.peran !== 'admin') {
    return (
      <>
        <SiteHeader mode="solid" />
        <main id="main-content" className="lp-container flex-1 py-12">
          <Card className="mx-auto max-w-lg p-8 text-center">
            <h1 className="font-display text-ink text-[24px] font-bold">Akses Khusus Admin</h1>
            <p className="text-muted mt-2 text-[15px]">
              Halaman ini hanya dapat diakses oleh akun dengan peran{' '}
              <code className="text-ink">admin</code>.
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

  const data = await getAdminDashboardData();
  return <AdminDashboardShell data={data} adminName={session.user.nama} />;
}
