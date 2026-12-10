'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { selesaikanCallbackAction } from '@/app/masuk/actions';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Card } from '@/components/ui/card';
import { selesaikanAuthBrowser } from '@/lib/auth/oauth-klien';
import { muatSesi } from '@/lib/auth/sesi-klien';

/**
 * Halaman callback Supabase Auth untuk tautan masuk (magic link) dan Google OAuth.
 * Diproses di browser supaya tautan magic link dengan fragmen `#access_token=...` bekerja di
 * browser/perangkat mana pun, lalu diverifikasi di server lewat `selesaikanCallbackAction`.
 */
export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    let batal = false;
    async function proses() {
      try {
        const hasil = await selesaikanAuthBrowser();
        if (batal) return;
        window.history.replaceState(null, '', '/auth/callback/');
        if (!hasil.ok) {
          router.replace('/masuk/?galat=tautan');
          return;
        }
        const cek = await selesaikanCallbackAction(hasil.next);
        if (batal) return;
        if (!cek.ok) {
          await muatSesi(true);
          router.replace(`/masuk/?galat=${cek.galat}`);
          return;
        }
        await muatSesi(true);
        router.replace(cek.tujuan);
        router.refresh();
      } catch {
        if (!batal) router.replace('/masuk/?galat=tautan');
      }
    }
    void proses();
    return () => {
      batal = true;
    };
  }, [router]);

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-16">
        <Card className="mx-auto max-w-md p-6 text-center sm:p-8">
          <h1 className="font-display text-ink text-[22px] font-extrabold">Memverifikasi masuk…</h1>
          <p role="status" className="text-muted mt-2 text-[14px]">
            Tunggu sebentar, kami sedang menyiapkan sesi akun kamu.
          </p>
        </Card>
      </main>
      <SiteFooter />
    </>
  );
}
