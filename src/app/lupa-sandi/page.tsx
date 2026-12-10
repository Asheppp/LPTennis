'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { kirimAturUlangAction } from '@/app/masuk/actions';

export default function LupaSandiPage() {
  const [email, setEmail] = useState('');
  const [terkirim, setTerkirim] = useState(false);
  const [mengirim, setMengirim] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMengirim(true);
    try {
      await kirimAturUlangAction(email);
      setTerkirim(true);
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
            <h1 className="font-display text-ink text-[28px] font-extrabold">Lupa Kata Sandi</h1>
            <p className="text-muted mt-1.5 text-[14px]">
              Masukkan email akun. Kami kirim tautan untuk mengatur kata sandi baru.
            </p>

            {terkirim ? (
              <p
                role="status"
                className="rounded-control text-navy-900 mt-6 border border-sky-300 bg-sky-100 px-4 py-3 text-[14px] font-medium"
              >
                Kalau email itu terdaftar, tautan atur ulang sudah dikirim. Periksa kotak masuk dan
                folder spam.
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <Input
                  name="email"
                  label="Email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@contoh.com"
                />
                <Button type="submit" variant="primary" fullWidth disabled={mengirim}>
                  {mengirim ? 'Mengirim...' : 'Kirim tautan'}
                </Button>
              </form>
            )}

            <p className="text-muted mt-5 text-center text-[14px]">
              <Link href="/masuk" className="font-semibold text-blue-600 hover:underline">
                Kembali ke halaman masuk
              </Link>
            </p>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
