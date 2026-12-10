'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { keluarAction } from '@/app/masuk/actions';
import { muatSesi } from '@/lib/auth/sesi-klien';
import { mulaiDaftarTotp, verifikasiKode, type PendaftaranTotp } from '@/lib/auth/mfa-klien';

/**
 * Layar verifikasi dua langkah untuk admin (Tahap 7). `daftar`: akun belum punya TOTP, tampilkan
 * QR + kunci penyiapan lalu minta kode pertama. `verifikasi`: minta kode 6 digit.
 */
export function VerifikasiDuaLangkah({ mode, nama }: { mode: 'daftar' | 'verifikasi'; nama: string }) {
  const router = useRouter();
  const [daftar, setDaftar] = useState<PendaftaranTotp | null>(null);
  const [kode, setKode] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();

  function mulaiDaftar() {
    setGalat(null);
    mulai(async () => {
      try {
        setDaftar(await mulaiDaftarTotp());
      } catch (err) {
        setGalat(err instanceof Error ? err.message : 'Pendaftaran gagal.');
      }
    });
  }

  function kirim(e: FormEvent) {
    e.preventDefault();
    setGalat(null);
    mulai(async () => {
      try {
        await verifikasiKode(kode, daftar?.factorId);
        router.refresh();
      } catch (err) {
        setGalat(err instanceof Error ? err.message : 'Verifikasi gagal.');
        setKode('');
      }
    });
  }

  async function keluar() {
    await keluarAction();
    await muatSesi(true);
    router.push('/');
    router.refresh();
  }

  const perluQr = mode === 'daftar';
  return (
    <main id="main-content" className="lp-container flex min-h-dvh items-center py-12">
      <Card className="mx-auto w-full max-w-md p-6 sm:p-8">
        <h1 className="font-display text-ink text-[24px] font-extrabold">Verifikasi dua langkah</h1>
        <p className="text-muted mt-1 text-[14px]">
          Halo {nama}. Panel admin memuat data pribadi pemesan, jadi selain kata sandi diperlukan kode
          dari aplikasi authenticator (Google Authenticator, Microsoft Authenticator, Aegis, dll.).
        </p>

        {perluQr && !daftar ? (
          <div className="mt-5">
            <p className="text-ink text-[14px]">Akun ini belum memakai verifikasi dua langkah.</p>
            <Button className="mt-3" fullWidth onClick={mulaiDaftar} disabled={sibuk}>
              {sibuk ? 'Menyiapkan…' : 'Atur sekarang'}
            </Button>
          </div>
        ) : null}

        {daftar ? (
          <div className="mt-5 space-y-3">
            <p className="text-ink text-[14px]">
              1. Pindai QR ini dengan aplikasi authenticator, atau masukkan kunci penyiapan secara manual.
            </p>
            {/* QR dari Supabase berupa data URI SVG. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={daftar.qr} alt="Kode QR verifikasi dua langkah" className="mx-auto h-48 w-48 bg-white p-2" />
            <p className="text-muted text-center text-[12px]">
              Kunci penyiapan:{' '}
              <code className="text-ink font-mono text-[13px] break-all select-all">{daftar.rahasia}</code>
            </p>
            <p className="text-ink text-[14px]">2. Masukkan kode 6 digit yang muncul di aplikasi.</p>
          </div>
        ) : null}

        {!perluQr || daftar ? (
          <form onSubmit={kirim} className="mt-4 space-y-3">
            <label className="block">
              <span className="text-ink text-[13px] font-semibold">Kode verifikasi</span>
              <input
                value={kode}
                onChange={(e) => setKode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                pattern="\d{6}"
                className="rounded-control border-border-strong mt-1.5 min-h-[48px] w-full border px-3 text-center font-mono text-[22px] tracking-[0.4em]"
              />
            </label>
            {galat ? (
              <p role="alert" className="text-danger text-[13px] font-medium">
                {galat}
              </p>
            ) : null}
            <Button type="submit" fullWidth disabled={sibuk || kode.length !== 6}>
              {sibuk ? 'Memeriksa…' : 'Verifikasi'}
            </Button>
          </form>
        ) : galat ? (
          <p role="alert" className="text-danger mt-3 text-[13px] font-medium">
            {galat}
          </p>
        ) : null}

        <button
          type="button"
          onClick={keluar}
          className="text-muted hover:text-ink mt-5 min-h-[44px] w-full text-[14px] font-semibold"
        >
          Keluar
        </button>
      </Card>
    </main>
  );
}
