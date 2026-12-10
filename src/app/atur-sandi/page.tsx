'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

type Status = 'memeriksa' | 'siap' | 'tautan-tidak-valid';

/** Halaman tujuan tautan atur ulang kata sandi dari Supabase Auth. */
export default function AturSandiPage() {
  const [status, setStatus] = useState<Status>('memeriksa');
  const [password, setPassword] = useState('');
  const [ulangi, setUlangi] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [selesai, setSelesai] = useState(false);
  const [mengirim, setMengirim] = useState(false);

  useEffect(() => {
    let batal = false;
    async function siapkan() {
      const supabase = getSupabaseBrowserClient();
      const kode = new URLSearchParams(window.location.search).get('code');
      if (kode) {
        const { error: err } = await supabase.auth.exchangeCodeForSession(kode);
        if (err) {
          if (!batal) setStatus('tautan-tidak-valid');
          return;
        }
      }
      // Tautan lama memakai hash access_token; klien browser sudah membacanya otomatis.
      const { data } = await supabase.auth.getSession();
      if (!batal) setStatus(data.session ? 'siap' : 'tautan-tidak-valid');
    }
    void siapkan();
    return () => {
      batal = true;
    };
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Kata sandi minimal 8 karakter.');
      return;
    }
    if (password !== ulangi) {
      setError('Ulangi kata sandi belum sama.');
      return;
    }
    setMengirim(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) {
        setError('Gagal menyimpan kata sandi. Minta tautan baru lalu coba lagi.');
        return;
      }
      await supabase.auth.signOut();
      setSelesai(true);
    } finally {
      setMengirim(false);
    }
  }

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-12">
        <div className="mx-auto max-w-md">
          <Card className="p-6 sm:p-8">
            <h1 className="font-display text-ink text-[28px] font-extrabold">
              Atur Kata Sandi Baru
            </h1>

            {status === 'memeriksa' ? (
              <p className="text-muted mt-4 text-[14px]" role="status">
                Memeriksa tautan...
              </p>
            ) : null}

            {status === 'tautan-tidak-valid' ? (
              <div className="mt-4 space-y-4">
                <p role="alert" className="text-danger text-[14px] font-medium">
                  Tautan ini tidak valid atau sudah kedaluwarsa.
                </p>
                <Link href="/lupa-sandi" className="font-semibold text-blue-600 hover:underline">
                  Minta tautan baru
                </Link>
              </div>
            ) : null}

            {selesai ? (
              <div className="mt-4 space-y-4">
                <p role="status" className="text-[14px] font-medium">
                  Kata sandi tersimpan. Silakan masuk dengan kata sandi baru.
                </p>
                <Link
                  href="/masuk"
                  className="inline-flex font-semibold text-blue-600 hover:underline"
                >
                  Ke halaman masuk
                </Link>
              </div>
            ) : null}

            {status === 'siap' && !selesai ? (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <Input
                  name="password"
                  label="Kata sandi baru"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  helperText="Minimal 8 karakter."
                />
                <Input
                  name="ulangi"
                  label="Ulangi kata sandi baru"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={ulangi}
                  onChange={(e) => setUlangi(e.target.value)}
                />
                {error ? (
                  <p role="alert" className="text-danger text-[13px] font-medium">
                    {error}
                  </p>
                ) : null}
                <Button type="submit" variant="primary" fullWidth disabled={mengirim}>
                  {mengirim ? 'Menyimpan...' : 'Simpan kata sandi'}
                </Button>
              </form>
            ) : null}
          </Card>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
