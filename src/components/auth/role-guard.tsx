'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Card } from '@/components/ui/card';
import type { UserRole } from '@/lib/store';
import { getCurrentUser, type PublicUser } from '@/lib/store/auth';
import { useClientNow, useDemoState } from '@/lib/store/hooks';

export interface RoleGuardProps {
  role: UserRole;
  children: (user: PublicUser) => ReactNode;
}

/**
 * Melindungi halaman berdasarkan peran sesi demo. Kalau belum masuk atau perannya tidak
 * sesuai, diarahkan ke `/masuk?callbackUrl=...&perlu=<peran>`.
 */
export function RoleGuard({ role, children }: RoleGuardProps) {
  const state = useDemoState();
  // `useClientNow` bernilai null sampai halaman terbuka di browser: sesi baru bisa dibaca saat itu.
  const mounted = useClientNow() !== null;
  const user = getCurrentUser(state);
  const allowed = user?.peran === role;
  const router = useRouter();
  const pathname = usePathname();

  // Sesi yang tadinya sah lalu hilang berarti pengguna menekan "Keluar": kembali ke beranda,
  // bukan ke halaman masuk.
  const wasAllowed = useRef(false);

  useEffect(() => {
    if (!mounted) return;
    if (allowed) {
      wasAllowed.current = true;
    } else if (wasAllowed.current && !user) {
      router.replace('/');
    } else {
      router.replace(`/masuk?callbackUrl=${encodeURIComponent(pathname)}&perlu=${role}`);
    }
  }, [mounted, allowed, user, router, pathname, role]);

  if (!mounted || !user || !allowed) {
    return (
      <>
        <SiteHeader mode="solid" />
        <main id="main-content" className="lp-container flex-1 py-12">
          <Card className="mx-auto max-w-lg p-8 text-center">
            <h1 className="font-display text-ink text-[24px] font-bold">Memeriksa akun...</h1>
            <p className="text-muted mt-2 text-[15px]" aria-live="polite">
              {mounted ? 'Mengarahkan ke halaman masuk...' : 'Sebentar, sedang memuat sesi demo.'}
            </p>
          </Card>
        </main>
        <SiteFooter />
      </>
    );
  }

  return <>{children(user)}</>;
}
