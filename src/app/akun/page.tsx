import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AkunPemainClient } from '@/components/akun/akun-pemain-client';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ambilProfilSesi, berandaUntukPeran } from '@/lib/auth/sesi';
import { ambilBookingSaya, ambilProfilPemain } from '@/lib/store/akun-pemain';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { getWibTodayString } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

/** Halaman Akun Pemain (PRD F-12): profil, penautan nomor WA, dan riwayat booking gabungan. */
export default async function AkunPage() {
  if (!getSupabasePublicEnv()) {
    return (
      <PesanAkun
        judul="Akun pemain belum aktif"
        isi="Supabase belum dikonfigurasi di lingkungan ini. Isi .env.local untuk mengaktifkan login pemain."
        tautan={{ href: '/', label: 'Kembali ke beranda' }}
      />
    );
  }

  const sesi = await ambilProfilSesi();
  if (!sesi) redirect('/masuk/?callbackUrl=%2Fakun&perlu=pemain');

  if (!sesi.aktif) {
    return (
      <PesanAkun
        judul="Akun dinonaktifkan"
        isi="Akun ini sedang nonaktif. Hubungi admin LP Tennis bila perlu bantuan."
        tautan={{ href: '/', label: 'Kembali ke beranda' }}
      />
    );
  }

  if (sesi.peran !== 'pemain') {
    const tujuan = berandaUntukPeran(sesi.peran);
    return (
      <PesanAkun
        judul="Halaman ini khusus akun pemain"
        isi={`Kamu sedang masuk sebagai ${sesi.peran}. Untuk mengelola jadwal atau rekap, buka dashboard kamu.`}
        tautan={{
          href: tujuan,
          label: sesi.peran === 'mitra' ? 'Buka Dashboard Mitra' : 'Buka Panel Admin',
        }}
      />
    );
  }

  const [profil, bookings] = await Promise.all([ambilProfilPemain(), ambilBookingSaya()]);

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-10 sm:py-12">
        <AkunPemainClient profil={profil} bookings={bookings} hariIni={getWibTodayString()} />
      </main>
      <SiteFooter />
    </>
  );
}

function PesanAkun({
  judul,
  isi,
  tautan,
}: {
  judul: string;
  isi: string;
  tautan: { href: string; label: string };
}) {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-12">
        <Card className="mx-auto max-w-lg p-6 text-center sm:p-8">
          <h1 className="font-display text-ink text-[24px] font-extrabold">{judul}</h1>
          <p className="text-muted mt-2 text-[14px]">{isi}</p>
          <div className="mt-6">
            <Link href={tautan.href} className={buttonVariants({ variant: 'primary' })}>
              {tautan.label}
            </Link>
          </div>
        </Card>
      </main>
      <SiteFooter />
    </>
  );
}
