'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DEMO_PASSWORD } from '@/data/users';
import type { UserRole } from '@/lib/store';
import {
  getCurrentUser,
  homePathForRole,
  loginAsDemoRole,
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

const DEMO_BUTTONS: Array<{ role: UserRole; hint: string }> = [
  { role: 'pemain', hint: 'Raka Pratama' },
  { role: 'mitra', hint: 'Pengelola OnoSant' },
  { role: 'admin', hint: 'Admin LP Tennis' },
];

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackPath(searchParams.get('callbackUrl'));
  const rawNeeded = searchParams.get('perlu');
  const neededRole: UserRole | null =
    rawNeeded === 'pemain' || rawNeeded === 'mitra' || rawNeeded === 'admin' ? rawNeeded : null;
  const currentUser = getCurrentUser(useDemoState());

  const [email, setEmail] = useState('');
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
      goAfterLogin(loginWithPassword(email, password));
    } catch (err) {
      setError(errorMessage(err, 'Gagal masuk. Coba lagi.'));
    }
  }

  function handleDemoLogin(role: UserRole) {
    setError(null);
    goAfterLogin(loginAsDemoRole(role));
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
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@email.com"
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

      <Card size="sm" className="bg-surface p-4">
        <p className="text-muted text-[12px] font-bold tracking-wide uppercase">
          Masuk cepat dengan akun demo
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {DEMO_BUTTONS.map(({ role, hint }) => (
            <Button
              key={role}
              type="button"
              variant={neededRole === role ? 'primary' : 'secondary'}
              onClick={() => handleDemoLogin(role)}
              aria-label={`Masuk sebagai ${ROLE_LABEL[role]} (${hint})`}
            >
              Masuk sebagai {ROLE_LABEL[role]}
            </Button>
          ))}
        </div>
        <p className="text-muted mt-3 text-[12px] leading-relaxed">
          Atau ketik manual: <code className="text-ink">pemain@lptennis.test</code>,{' '}
          <code className="text-ink">mitra.onosant@lptennis.test</code>,{' '}
          <code className="text-ink">mitra.unity@lptennis.test</code>, atau{' '}
          <code className="text-ink">admin@lptennis.test</code> dengan kata sandi{' '}
          <code className="text-ink">{DEMO_PASSWORD}</code>.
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
