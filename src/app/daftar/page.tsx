'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { registerPlayer } from '@/lib/store/auth';
import { errorMessage } from '@/lib/store/errors';

export default function DaftarPage() {
  const router = useRouter();
  const [nama, setNama] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [noWa, setNoWa] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      registerPlayer({ nama, username, email, noWa, password });
      router.push('/');
    } catch (err) {
      setError(errorMessage(err, 'Pendaftaran gagal. Coba lagi.'));
    }
  }

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-12">
        <div className="mx-auto max-w-md space-y-6">
          <Card className="p-6 sm:p-8">
            <h1 className="font-display text-ink text-[28px] font-extrabold">Daftar Akun Pemain</h1>
            <p className="text-muted mt-1.5 text-[14px]">
              Satu akun untuk booking di semua venue dan menyimpan riwayat booking kamu.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Input
                name="nama"
                label="Nama lengkap"
                autoComplete="name"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Raka Pratama"
              />
              <Input
                name="username"
                label="Username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: raka.pratama"
                helperText="Dipakai untuk masuk. Huruf kecil, angka, titik, atau garis bawah."
              />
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
                name="noWa"
                label="Nomor WhatsApp"
                type="tel"
                autoComplete="tel"
                required
                value={noWa}
                onChange={(e) => setNoWa(e.target.value)}
                placeholder="0812xxxxxxxx"
              />
              <Input
                name="password"
                label="Kata sandi (min. 6 karakter)"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
                Daftar Sekarang
              </Button>
            </form>

            <p className="text-muted mt-4 text-[12px] leading-relaxed">
              Mode demo: akun disimpan di browser ini saja dan hilang saat data demo direset. Jangan
              memakai kata sandi yang kamu pakai di tempat lain.
            </p>

            <p className="text-muted mt-5 text-center text-[14px]">
              Sudah punya akun?{' '}
              <Link href="/masuk" className="font-semibold text-blue-600 hover:underline">
                Masuk
              </Link>
            </p>
          </Card>

          <Card size="sm" className="bg-surface p-4 text-[14px]">
            <p className="text-ink font-semibold">Pemilik atau pengelola lapangan?</p>
            <p className="text-muted mt-1">
              Akun mitra dibuat setelah pendaftaran venue disetujui admin.
            </p>
            <Link
              href="/daftar-venue"
              className="mt-2 inline-flex min-h-[44px] items-center font-semibold text-blue-600 hover:underline"
            >
              Ajukan pendaftaran venue →
            </Link>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
