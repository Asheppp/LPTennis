'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { mulaiMasukGoogle } from '@/lib/auth/oauth-klien';
import { muatSesi, useSesi } from '@/lib/auth/sesi-klien';
import { cn } from '@/lib/format';
import { safeCallbackPath } from '@/lib/store/auth';
import { kirimTautanMasukAction, masukAction } from './actions';

type Peran = 'pemain' | 'mitra' | 'admin' | 'pemantau';
type TabMasuk = 'pemain' | 'staf';

const ROLE_LABEL: Record<Peran, string> = {
  pemain: 'Pemain',
  mitra: 'Mitra',
  admin: 'Admin',
  pemantau: 'Pemantau',
};

const GALAT_CALLBACK: Record<string, string> = {
  tautan: 'Tautan masuk tidak valid atau sudah kedaluwarsa. Minta tautan baru.',
  nonaktif: 'Akun ini sedang dinonaktifkan. Hubungi admin LP Tennis.',
};

/**
 * Tombol Google hanya tampil bila provider Google sudah diaktifkan di Supabase
 * (Authentication → Providers). Tanpa itu Supabase membalas halaman error mentah.
 */
const LOGIN_GOOGLE = process.env.NEXT_PUBLIC_LOGIN_GOOGLE === '1';

function beranda(peran: string): string {
  if (peran === 'admin' || peran === 'pemantau') return '/admin';
  if (peran === 'mitra') return '/mitra';
  return '/akun';
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackPath(searchParams.get('callbackUrl'));
  const rawNeeded = searchParams.get('perlu');
  const neededRole: Peran | null =
    rawNeeded === 'pemain' ||
    rawNeeded === 'mitra' ||
    rawNeeded === 'admin' ||
    rawNeeded === 'pemantau'
      ? rawNeeded
      : null;
  const galatUrl = searchParams.get('galat');
  const pesanGalatUrl = galatUrl ? (GALAT_CALLBACK[galatUrl] ?? null) : null;
  const { user } = useSesi();

  const tabAwal: TabMasuk =
    neededRole === 'mitra' ||
    neededRole === 'admin' ||
    neededRole === 'pemantau' ||
    callbackUrl?.startsWith('/mitra') ||
    callbackUrl?.startsWith('/admin')
      ? 'staf'
      : 'pemain';

  const [tab, setTab] = useState<TabMasuk>(tabAwal);

  // State tab Pemain (magic link + Google)
  const [emailPemain, setEmailPemain] = useState('');
  const [tautanTerkirim, setTautanTerkirim] = useState<string | null>(null);
  const [galatPemain, setGalatPemain] = useState<string | null>(null);
  const [mengirimTautan, setMengirimTautan] = useState(false);
  const [memuatGoogle, setMemuatGoogle] = useState(false);

  // State tab Mitra / Admin (email + kata sandi)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  async function handleKirimTautan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGalatPemain(null);
    setTautanTerkirim(null);
    setMengirimTautan(true);
    try {
      const hasil = await kirimTautanMasukAction(emailPemain, callbackUrl);
      if (!hasil.ok) {
        setGalatPemain(hasil.pesan);
        return;
      }
      setTautanTerkirim(emailPemain.trim().toLowerCase());
    } catch {
      setGalatPemain('Gagal mengirim tautan masuk. Periksa koneksi lalu coba lagi.');
    } finally {
      setMengirimTautan(false);
    }
  }

  async function handleMasukGoogle() {
    setGalatPemain(null);
    setMemuatGoogle(true);
    try {
      const pesan = await mulaiMasukGoogle(callbackUrl);
      if (pesan) {
        setGalatPemain(pesan);
        setMemuatGoogle(false);
      }
    } catch {
      setGalatPemain('Gagal memulai login Google. Periksa koneksi lalu coba lagi.');
      setMemuatGoogle(false);
    }
  }

  async function handleSubmitStaf(e: FormEvent<HTMLFormElement>) {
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
          (neededRole === 'admin'
            ? hasil.peran === 'admin' || hasil.peran === 'pemantau'
            : hasil.peran === neededRole));
      router.push(bolehCallback ? callbackUrl : beranda(hasil.peran));
      router.refresh();
    } catch {
      setError('Gagal masuk. Periksa koneksi lalu coba lagi.');
    } finally {
      setMengirim(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      {pesanGalatUrl ? (
        <p
          role="alert"
          className="rounded-control border-danger-border bg-danger-bg text-danger border px-4 py-3 text-[14px] font-medium"
        >
          {pesanGalatUrl}
        </p>
      ) : null}

      {neededRole ? (
        <p
          role="status"
          className="rounded-control text-navy-900 border border-sky-300 bg-sky-100 px-4 py-3 text-[14px] font-medium"
        >
          {user
            ? `Kamu masuk sebagai ${user.nama} (${ROLE_LABEL[user.peran].toLowerCase()}). `
            : ''}
          Halaman tadi butuh akun <strong>{ROLE_LABEL[neededRole].toLowerCase()}</strong>. Silakan
          masuk dengan akun yang sesuai.
        </p>
      ) : null}

      <Card className="p-6 sm:p-8">
        <h1 className="font-display text-ink text-[28px] font-extrabold">Masuk ke LP Tennis</h1>

        <div
          role="tablist"
          aria-label="Pilih cara masuk"
          className="border-border bg-bg mt-5 grid grid-cols-2 gap-1 rounded-[12px] border p-1"
        >
          {(
            [
              ['pemain', 'Pemain'],
              ['staf', 'Mitra / Admin'],
            ] as const
          ).map(([id, label]) => {
            const aktif = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={aktif}
                onClick={() => setTab(id)}
                className={cn(
                  'min-h-[44px] rounded-[9px] px-3 text-[14px] font-semibold transition-colors',
                  aktif
                    ? 'bg-navy-900 text-white shadow-sm'
                    : 'text-muted hover:text-ink bg-transparent',
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        {tab === 'pemain' ? (
          <div className="mt-5 space-y-5">
            <p className="text-muted text-[14px]">
              Akun pemain bersifat opsional untuk melihat riwayat booking gabungan dan mengisi data
              booking otomatis. Tanpa akun, kamu tetap bisa booking dan memantau pesanan di{' '}
              <Link href="/cek-pesanan" className="font-semibold text-blue-600 hover:underline">
                Cek pesanan
              </Link>
              .
            </p>

            {LOGIN_GOOGLE ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  disabled={memuatGoogle}
                  onClick={handleMasukGoogle}
                >
                  {memuatGoogle ? 'Mengarahkan ke Google...' : 'Lanjutkan dengan Google'}
                </Button>

                <div className="flex items-center gap-3">
                  <span className="bg-border h-px flex-1" aria-hidden="true" />
                  <span className="text-muted text-[12px] font-medium">atau lewat email</span>
                  <span className="bg-border h-px flex-1" aria-hidden="true" />
                </div>
              </>
            ) : null}

            {tautanTerkirim ? (
              <div
                role="status"
                className="rounded-control border border-sky-300 bg-sky-100 px-4 py-3 text-[14px] text-navy-900"
              >
                <p className="font-semibold">Tautan masuk terkirim</p>
                <p className="mt-1">
                  Periksa kotak masuk (atau spam) <strong>{tautanTerkirim}</strong> lalu klik
                  tautan untuk masuk tanpa kata sandi.
                </p>
              </div>
            ) : null}

            <form onSubmit={handleKirimTautan} className="space-y-4">
              <Input
                name="email-pemain"
                label="Email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={emailPemain}
                onChange={(e) => setEmailPemain(e.target.value)}
                placeholder="nama@contoh.com"
                helperText="Kami kirim tautan sekali klik. Jika belum punya akun, akun dibuat otomatis."
              />

              {galatPemain ? (
                <p
                  role="alert"
                  className="rounded-control border-danger-border bg-danger-bg text-danger border px-3 py-2 text-[13px] font-medium"
                >
                  {galatPemain}
                </p>
              ) : null}

              <Button type="submit" variant="primary" fullWidth disabled={mengirimTautan}>
                {mengirimTautan ? 'Mengirim tautan...' : 'Kirim tautan masuk'}
              </Button>
            </form>
          </div>
        ) : (
          <div className="mt-5">
            <p className="text-muted text-[14px]">
              Khusus pengelola venue (mitra), admin, dan pemantau LP Tennis.
            </p>

            <form onSubmit={handleSubmitStaf} className="mt-5 space-y-4">
              <Input
                name="email"
                label="Email atau username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin atau nama@contoh.com"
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
          </div>
        )}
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
