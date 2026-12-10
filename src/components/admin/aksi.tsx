'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
import type { HasilAdmin } from '@/app/admin/actions';
import { Button, type ButtonVariant } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import { cn } from '@/lib/format';

/**
 * Tombol aksi panel admin. Aksi berupa server action yang sudah di-`bind` di server component
 * (mis. `hapusDataPemesanAction.bind(null, id)`), jadi komponen ini tidak tahu detail datanya.
 * Toast sukses hanya setelah aksi berhasil; halaman disegarkan lewat `router.refresh()`.
 */

type AksiTanpaInput = () => Promise<HasilAdmin<object>>;
type AksiDenganAlasan = (alasan: string, angka: number) => Promise<HasilAdmin<object>>;

/** Tombol langsung tanpa dialog, untuk aksi yang mudah dibalik (mis. check-in, ubah status). */
export function TombolAksi({
  aksi,
  children,
  sukses,
  variant = 'secondary',
  kecil = true,
  ke,
}: {
  aksi: AksiTanpaInput;
  children: ReactNode;
  sukses: string;
  variant?: ButtonVariant;
  kecil?: boolean;
  /** Pindah ke path ini setelah berhasil. */
  ke?: string;
}) {
  const router = useRouter();
  const [sibuk, mulai] = useTransition();
  return (
    <Button
      variant={variant}
      disabled={sibuk}
      className={kecil ? 'min-h-[36px] px-3 py-1.5 text-[13px] pointer-coarse:min-h-[44px]' : undefined}
      onClick={() =>
        mulai(async () => {
          const hasil = await aksi();
          if (!hasil.ok) {
            showToast(hasil.pesan, 'danger');
            return;
          }
          showToast(sukses, 'success');
          if (ke) router.push(ke);
          else router.refresh();
        })
      }
    >
      {sibuk ? 'Memproses…' : children}
    </Button>
  );
}

/**
 * Tombol + dialog konfirmasi (DESIGN-ADMIN §5.7). Untuk tindakan yang tidak bisa dibatalkan,
 * pakai `bahaya`: tombol merah dan, bila `ketikUlang` diisi, admin harus mengetik ulang teks itu.
 */
export function DialogAksi({
  label,
  judul,
  isi,
  konfirmasi,
  sukses,
  aksi,
  alasan,
  angka,
  bahaya = false,
  ketikUlang,
  variantPemicu = 'secondary',
  ke,
  testId,
}: {
  label: ReactNode;
  judul: string;
  isi: ReactNode;
  konfirmasi: string;
  sukses: string;
  aksi: AksiDenganAlasan;
  /** Label kolom alasan; kosongkan bila aksi tidak butuh alasan. */
  alasan?: string;
  /** Kolom angka (mis. jumlah refund dalam rupiah). */
  angka?: { label: string; awal: number; maks: number };
  bahaya?: boolean;
  ketikUlang?: string;
  variantPemicu?: ButtonVariant;
  ke?: string;
  testId?: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [teks, setTeks] = useState('');
  const [ulang, setUlang] = useState('');
  const [nilai, setNilai] = useState(String(angka?.awal ?? ''));
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();

  const bisa =
    !sibuk &&
    (!alasan || teks.trim().length >= 3) &&
    (!angka || (Number(nilai) > 0 && Number(nilai) <= angka.maks && Number.isInteger(Number(nilai)))) &&
    (!ketikUlang || ulang.trim().toLowerCase() === ketikUlang.toLowerCase());

  function buka() {
    setTeks('');
    setUlang('');
    setNilai(String(angka?.awal ?? ''));
    setGalat(null);
    ref.current?.showModal();
  }

  function kirim() {
    mulai(async () => {
      const hasil = await aksi(teks.trim(), Number(nilai) || 0);
      if (!hasil.ok) {
        setGalat(hasil.pesan);
        return;
      }
      ref.current?.close();
      showToast(sukses, 'success');
      if (ke) router.push(ke);
      else router.refresh();
    });
  }

  return (
    <>
      <Button
        variant={variantPemicu}
        onClick={buka}
        className="min-h-[36px] px-3 py-1.5 text-[13px] pointer-coarse:min-h-[44px]"
        data-testid={testId}
      >
        {label}
      </Button>
      <dialog
        ref={ref}
        aria-labelledby={`${id}-judul`}
        className="rounded-card m-auto w-[min(480px,calc(100vw-32px))] border-0 bg-white p-0 shadow-xl backdrop:bg-navy-900/50"
      >
        <form
          method="dialog"
          className="p-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (bisa) kirim();
          }}
        >
          <h2 id={`${id}-judul`} className={cn('font-display text-[18px] font-bold', bahaya ? 'text-danger' : 'text-ink')}>
            {judul}
          </h2>
          <div className="text-ink mt-2 space-y-2 text-[14px]">{isi}</div>
          {angka ? (
            <label className="mt-4 block">
              <span className="text-ink text-[13px] font-semibold">{angka.label}</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={angka.maks}
                step={1}
                value={nilai}
                onChange={(e) => setNilai(e.target.value)}
                className="rounded-control border-border-strong mt-1.5 min-h-[44px] w-full border px-3 text-[14px] tabular-nums"
              />
            </label>
          ) : null}
          {alasan ? (
            <label className="mt-4 block">
              <span className="text-ink text-[13px] font-semibold">{alasan}</span>
              <textarea
                value={teks}
                onChange={(e) => setTeks(e.target.value)}
                rows={3}
                maxLength={500}
                required
                className="rounded-control border-border-strong mt-1.5 w-full border px-3 py-2 text-[14px]"
              />
            </label>
          ) : null}
          {ketikUlang ? (
            <label className="mt-3 block">
              <span className="text-ink text-[13px] font-semibold">
                Ketik <strong>{ketikUlang}</strong> untuk melanjutkan
              </span>
              <input
                value={ulang}
                onChange={(e) => setUlang(e.target.value)}
                autoComplete="off"
                className="rounded-control border-border-strong mt-1.5 min-h-[44px] w-full border px-3 text-[14px]"
              />
            </label>
          ) : null}
          {galat ? (
            <p role="alert" className="text-danger mt-3 text-[13px] font-medium">
              {galat}
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => ref.current?.close()} disabled={sibuk}>
              Batal
            </Button>
            <Button type="submit" variant={bahaya ? 'danger' : 'primary'} disabled={!bisa}>
              {sibuk ? 'Memproses…' : konfirmasi}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** WA/email tersamar dengan tombol mata; membuka data penuh tercatat di log (AD-25). */
export function KontakSamaran({
  wa,
  email,
  lihat,
}: {
  wa: string | null;
  email: string | null;
  lihat: () => Promise<HasilAdmin<{ noWa: string | null; email: string | null }>>;
}) {
  const [penuh, setPenuh] = useState<{ noWa: string | null; email: string | null } | null>(null);
  const [sibuk, mulai] = useTransition();

  // Sembunyikan lagi setelah 60 detik supaya data tidak tertinggal di layar.
  useEffect(() => {
    if (!penuh) return;
    const t = window.setTimeout(() => setPenuh(null), 60_000);
    return () => window.clearTimeout(t);
  }, [penuh]);

  const tampilWa = penuh ? penuh.noWa : wa;
  const tampilEmail = penuh ? penuh.email : email;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="tabular-nums">
        {tampilWa ?? '–'}
        {tampilEmail ? <span className="text-muted block text-[12px]">{tampilEmail}</span> : null}
      </span>
      {wa || email ? (
        <button
          type="button"
          disabled={sibuk}
          aria-label={penuh ? 'Samarkan lagi' : 'Lihat kontak lengkap (tercatat di log)'}
          title={penuh ? 'Samarkan lagi' : 'Lihat lengkap (tercatat di log)'}
          className="text-muted hover:text-ink hover:bg-bg inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          onClick={() => {
            if (penuh) {
              setPenuh(null);
              return;
            }
            mulai(async () => {
              const hasil = await lihat();
              if (!hasil.ok) showToast(hasil.pesan, 'danger');
              else setPenuh({ noWa: hasil.noWa, email: hasil.email });
            });
          }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {penuh ? <path d="m3 3 18 18" /> : null}
          </svg>
        </button>
      ) : null}
    </span>
  );
}
