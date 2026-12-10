import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminShell, type BadgeSidebar } from '@/components/admin/shell';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ambilPerhatian } from '@/lib/admin/data';
import { ambilProfilSesi } from '@/lib/auth/sesi';
import { getSupabasePublicEnv } from '@/lib/supabase/env';

export const metadata: Metadata = {
  title: 'Admin — LP Tennis',
  robots: { index: false, follow: false },
};

/**
 * Penjaga halaman admin: sesi Supabase + peran admin/pemantau aktif, lalu kerangka sidebar.
 * Halaman operasional menolak pemantau sendiri lewat `wajibAdminPenuh()`.
 */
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
  if (profil.peran !== 'admin' && profil.peran !== 'pemantau') {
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

  let badge: BadgeSidebar = { antrian: 0, antrianMendesak: false, pengajuan: 0, refund: 0 };
  try {
    if (profil.peran !== 'admin') throw new Error('badge hanya untuk admin');
    const p = await ambilPerhatian();
    badge = {
      antrian: p.menunggu_konfirmasi + p.menunggu_bayar,
      antrianMendesak: p.hampir_hangus > 0,
      pengajuan: p.pengajuan_menunggu,
      refund: p.refund_menunggu,
    };
  } catch {
    // Badge bersifat pelengkap; halaman tetap tampil.
  }

  return (
    <AdminShell nama={profil.nama} peran={profil.peran} badge={badge}>
      <main id="main-content">{children}</main>
    </AdminShell>
  );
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
