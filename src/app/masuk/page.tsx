'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { muatSesi, useSesi } from '@/lib/auth/sesi-klien';
import { safeCallbackPath } from '@/lib/store/auth';
import { masukAction } from './actions';

type Peran = 'pemain' | 'mitra' | 'admin';

const ROLE_LABEL: Record<Peran, string> = {
  pemain: 'Pemain',
  mitra: 'Mitra',
  admin: 'Admin',
};

function beranda(peran: string): string {
  if (peran === 'admin') return '/admin';
  if (peran === 'mitra') return '/mitra';
  return '/';
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackPath(searchParams.get('callbackUrl'));
  const rawNeeded = searchParams.get('perlu');
  const neededRole: Peran | null =
    rawNeeded === 'pemain' || rawNeeded === 'mitra' || rawNeeded === 'admin' ? rawNeeded : null;
  const { user } = useSesi();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMengirim(true);
    try {
      const hasil = await masukAction(email, password);
      if (!hasil.ok) {
        setError(hasil.pesan);
        return;
      }
      await muatSesi(true);
      const bolehCallback =
        callbackUrl &&
        (!neededRole ||
          (neededRole === 'admin' ? hasil.peran === 'admin' : hasil.peran === neededRole));
      router.push(bolehCallback ? callbackUrl : beranda(hasil.peran));
      router.refresh();
    } catch {
      setError('Gagal masuk. Periksa koneksi lalu coba lagi.');
    } finally {
      setMengirim(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      {neededRole ? (
        <p
          role="status"
          className="rounded-control text-navy-900 border border-sky-300 bg-sky-100 px-4 py-3 text-[14px] font-medium"
        >
          {user
            ? `Kamu masuk sebagai ${user.nama} (${ROLE_LABEL[user.peran === 'pemantau' ? 'pemain' : (user.peran as Peran)].toLowerCase()}). `
            : ''}
          Halaman tadi butuh akun <strong>{ROLE_LABEL[neededRole].toLowerCase()}</strong>. Silakan
          masuk dengan akun yang sesuai.
        </p>
      ) : null}

      <Card className="p-6 sm:p-8">
        <h1 className="font-display text-ink text-[28px] font-extrabold">Masuk ke LP Tennis</h1>
        <p className="text-muted mt-1.5 text-[14px]">
          Masuk sebagai mitra pengelola venue atau admin. Pemain tidak perlu akun: cukup kode
          booking dan nomor WhatsApp di{' '}
          <Link href="/cek-pesanan" className="font-semibold text-blue-600 hover:underline">
            Cek pesanan
          </Link>
          .
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@contoh.com"
          />
          <Input
            name="password"
            label="Kata sandi"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan kata sandi"
          />

          {error ? (
            <p
              role="alert"
              className="rounded-control border-danger-border bg-danger-bg text-danger border px-3 py-2 text-[13px] font-medium"
            >
              {error}
            </p>
          ) : null}

          <Button type="submit" variant="primary" fullWidth disabled={mengirim}>
            {mengirim ? 'Memeriksa...' : 'Masuk'}
          </Button>
        </form>

        <p className="text-muted mt-5 text-center text-[14px]">
          <Link href="/lupa-sandi" className="font-semibold text-blue-600 hover:underline">
            Lupa kata sandi?
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function MasukPage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-12">
        <Suspense fallback={<p className="text-muted text-center">Memuat formulir masuk...</p>}>
          <LoginFormContent />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
