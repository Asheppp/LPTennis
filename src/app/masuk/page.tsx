'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { getCsrfToken, getSession, signIn } from 'next-auth/react';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void getCsrfToken();
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    await getCsrfToken();
    const res = await signIn('credentials', {
      email,
      password,
      redirect: false,
    });

    if (!res || res.error) {
      setError('Email atau kata sandi tidak cocok.');
      setLoading(false);
      return;
    }

    const session = await getSession();
    const role = session?.user?.peran;
    if (callbackUrl) {
      router.push(callbackUrl);
    } else if (role === 'mitra') {
      router.push('/mitra');
    } else if (role === 'admin') {
      router.push('/admin');
    } else {
      router.push('/');
    }
    router.refresh();
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword('lptennis123');
    setError(null);
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <Card className="p-6 sm:p-8">
        <h1 className="font-display text-ink text-[28px] font-extrabold">Masuk ke LP Tennis</h1>
        <p className="text-muted mt-1.5 text-[14px]">
          Masuk sebagai pemain, mitra pengelola venue, atau admin.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            name="email"
            label="Email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@email.com"
          />
          <Input
            name="password"
            label="Kata sandi"
            type="password"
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

          <Button type="submit" variant="primary" fullWidth disabled={loading}>
            {loading ? 'Memeriksa akun...' : 'Masuk'}
          </Button>
        </form>

        <p className="text-muted mt-5 text-center text-[14px]">
          Belum punya akun?{' '}
          <Link href="/daftar" className="font-semibold text-blue-600 hover:underline">
            Daftar di sini
          </Link>
        </p>
      </Card>

      <Card size="sm" className="bg-surface p-4">
        <p className="text-muted text-[12px] font-bold tracking-wide uppercase">
          Akun Contoh Development (sandi: lptennis123)
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => fillDemo('mitra@lptennis.id')}>
            Mitra (Venue A–C)
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => fillDemo('mitra-timur@lptennis.id')}
          >
            Mitra Timur (Venue D–F)
          </Button>
          <Button type="button" variant="secondary" onClick={() => fillDemo('admin@lptennis.id')}>
            Admin
          </Button>
          <Button type="button" variant="secondary" onClick={() => fillDemo('pemain@lptennis.id')}>
            Pemain
          </Button>
        </div>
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
