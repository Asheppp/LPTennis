'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';

export default function DaftarPage() {
  const router = useRouter();
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [noWa, setNoWa] = useState('');
  const [password, setPassword] = useState('');
  const [peran, setPeran] = useState<'pemain' | 'mitra'>('pemain');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama, email, noWa, password, peran }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Pendaftaran gagal.');
        setLoading(false);
        return;
      }

      await signIn('credentials', { email, password, redirect: false });
      router.push(peran === 'mitra' ? '/mitra' : '/');
      router.refresh();
    } catch {
      setError('Gagal menghubungi server.');
      setLoading(false);
    }
  }

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-12">
        <div className="mx-auto max-w-md">
          <Card className="p-6 sm:p-8">
            <h1 className="font-display text-ink text-[28px] font-extrabold">Daftar Akun Baru</h1>
            <p className="text-muted mt-1.5 text-[14px]">
              Buat akun pemain untuk simpan riwayat booking, atau daftar sebagai mitra pengelola
              venue.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Input
                name="nama"
                label="Nama lengkap"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Raka Pratama"
              />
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
                name="noWa"
                label="Nomor WhatsApp"
                type="tel"
                required
                value={noWa}
                onChange={(e) => setNoWa(e.target.value)}
                placeholder="0812xxxxxxxx"
              />
              <Input
                name="password"
                label="Kata sandi (min. 6 karakter)"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Select
                name="peran"
                label="Daftar sebagai"
                value={peran}
                onChange={(e) => setPeran(e.target.value as 'pemain' | 'mitra')}
              >
                <option value="pemain">Pemain Tenis</option>
                <option value="mitra">Mitra Pengelola Venue</option>
              </Select>

              {error ? (
                <p
                  role="alert"
                  className="rounded-control border-danger-border bg-danger-bg text-danger border px-3 py-2 text-[13px] font-medium"
                >
                  {error}
                </p>
              ) : null}

              <Button type="submit" variant="primary" fullWidth disabled={loading}>
                {loading ? 'Mendaftarkan...' : 'Daftar Sekarang'}
              </Button>
            </form>

            <p className="text-muted mt-5 text-center text-[14px]">
              Sudah punya akun?{' '}
              <Link href="/masuk" className="font-semibold text-blue-600 hover:underline">
                Masuk
              </Link>
            </p>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
