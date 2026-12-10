import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ambilProfilSesi } from '@/lib/auth/sesi';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'Dashboard Admin — LP Tennis',
  robots: { index: false, follow: false },
};

/** Penjaga halaman admin: sesi Supabase + peran admin. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  if (!getSupabasePublicEnv()) {
    return (
      <Pesan
        judul="Supabase belum dikonfigurasi"
        isi="Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env.local lalu jalankan ulang server."
      />
    );
  }

  const profil = await ambilProfilSesi();
  if (!profil) redirect('/masuk/?callbackUrl=%2Fadmin&perlu=admin');
  if (profil.peran !== 'admin') {
    return (
      <Pesan
        judul="Halaman ini untuk admin"
        isi="Akun yang sedang masuk bukan admin LP Tennis. Kalau kamu mengelola venue, buka Dashboard Mitra."
      />
    );
  }
  if (!profil.aktif) {
    return (
      <Pesan
        judul="Akun dinonaktifkan"
        isi="Akun admin ini sedang tidak aktif. Hubungi pemilik sistem untuk mengaktifkan kembali."
      />
    );
  }

  return children;
}

function Pesan({ judul, isi }: { judul: string; isi: string }) {
  return (
    <main id="main-content" className="lp-container flex min-h-dvh items-center py-12">
      <Card className="mx-auto w-full max-w-lg p-6 text-center sm:p-8">
        <h1 className="font-display text-ink text-[24px] font-extrabold">{judul}</h1>
        <p className="text-muted mt-2 text-[14px]">{isi}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link href="/mitra" className={buttonVariants({ variant: 'primary' })}>
            Dashboard Mitra
          </Link>
          <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
            Ke beranda
          </Link>
        </div>
      </Card>
    </main>
  );
}
