'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { UserRole } from '@/lib/store';
import {
  getCurrentUser,
  homePathForRole,
  loginWithPassword,
  safeCallbackPath,
  type PublicUser,
} from '@/lib/store/auth';
import { useDemoState } from '@/lib/store/hooks';
import { errorMessage } from '@/lib/store/errors';

const ROLE_LABEL: Record<UserRole, string> = {
  pemain: 'Pemain',
  mitra: 'Mitra',
  admin: 'Admin',
};

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackPath(searchParams.get('callbackUrl'));
  const rawNeeded = searchParams.get('perlu');
  const neededRole: UserRole | null =
    rawNeeded === 'pemain' || rawNeeded === 'mitra' || rawNeeded === 'admin' ? rawNeeded : null;
  const currentUser = getCurrentUser(useDemoState());

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  function goAfterLogin(user: PublicUser) {
    const canUseCallback = callbackUrl && (!neededRole || neededRole === user.peran);
    router.push(canUseCallback ? callbackUrl : homePathForRole(user.peran));
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      goAfterLogin(loginWithPassword(username, password));
    } catch (err) {
      setError(errorMessage(err, 'Gagal masuk. Coba lagi.'));
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      {neededRole ? (
        <p
          role="status"
          className="rounded-control text-navy-900 border border-sky-300 bg-sky-100 px-4 py-3 text-[14px] font-medium"
        >
          {currentUser
            ? `Kamu masuk sebagai ${currentUser.nama} (${ROLE_LABEL[currentUser.peran].toLowerCase()}). `
            : ''}
          Halaman tadi butuh akun <strong>{ROLE_LABEL[neededRole].toLowerCase()}</strong>. Silakan
          masuk dengan akun yang sesuai.
        </p>
      ) : null}

      <Card className="p-6 sm:p-8">
        <h1 className="font-display text-ink text-[28px] font-extrabold">Masuk ke LP Tennis</h1>
        <p className="text-muted mt-1.5 text-[14px]">
          Masuk sebagai pemain, mitra pengelola venue, atau admin.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            name="username"
            label="Username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Masukkan username"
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

          <Button type="submit" variant="primary" fullWidth>
            Masuk
          </Button>
        </form>

        <p className="text-muted mt-5 text-center text-[14px]">
          Belum punya akun?{' '}
          <Link href="/daftar" className="font-semibold text-blue-600 hover:underline">
            Daftar di sini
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
