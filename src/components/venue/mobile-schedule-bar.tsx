'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Button, buttonVariants } from '@/components/ui/button';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { cn, formatRupiah } from '@/lib/format';
import { useTickingNow } from '@/lib/store/hooks';

/** Ringkasan pilihan yang sama persis dengan kartu "Ringkasan booking". */
export interface MobileBarSelection {
  hoursCount: number;
  courtName: string;
  /** Total bayar dari ringkasan (sewa + tambahan). Tidak dihitung ulang di bar. */
  total: number;
}

export interface MobileBarLock {
  kode: string;
  /** ISO timestamp batas kunci slot. */
  expiresAt: string;
}

export interface MobileScheduleBarProps {
  startingPrice: number;
  selection: MobileBarSelection | null;
  lock: MobileBarLock | null;
  submitting: boolean;
  /** Aksi yang sama dengan tombol "Bayar Sekarang" di ringkasan. */
  onPay: () => void;
  onPickSchedule: () => void;
  /** Bar baru muncul setelah tombol atas ini lewat dari layar (DESIGN.md §9.4). */
  topCtaId?: string;
  /** Bar disembunyikan selama tombol bayar di ringkasan terlihat. */
  payButtonId: string;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Tinggi bar (tanpa safe area), dipakai untuk padding bawah halaman. */
export const MOBILE_BAR_HEIGHT_PX = 76;

/**
 * Bar bawah HP yang mengikuti status booking:
 * belum pilih jam → "Mulai dari" + Pilih jadwal; sudah pilih → total + Lanjut bayar;
 * slot dikunci → hitung mundur + Lanjut ke pembayaran. Disembunyikan saat tombol bayar di
 * ringkasan terlihat, supaya tidak ada dua tombol bayar sekaligus.
 */
export function MobileScheduleBar({
  startingPrice,
  selection,
  lock,
  submitting,
  onPay,
  onPickSchedule,
  topCtaId = 'top-schedule-cta',
  payButtonId,
}: MobileScheduleBarProps) {
  const reducedMotion = usePrefersReducedMotion();
  const noObserver = typeof IntersectionObserver === 'undefined';
  const [pastTopCta, setPastTopCta] = useState(false);
  const [payVisible, setPayVisible] = useState(false);
  const now = useTickingNow(lock !== null);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observers: IntersectionObserver[] = [];

    const top = document.getElementById(topCtaId);
    if (top) {
      const observer = new IntersectionObserver(([entry]) => {
        if (entry) setPastTopCta(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      });
      observer.observe(top);
      observers.push(observer);
    }

    const pay = document.getElementById(payButtonId);
    if (pay) {
      const observer = new IntersectionObserver(([entry]) => {
        if (entry) setPayVisible(entry.isIntersecting);
      });
      observer.observe(pay);
      observers.push(observer);
    }

    return () => observers.forEach((o) => o.disconnect());
  }, [topCtaId, payButtonId]);

  const showBar = noObserver || (pastTopCta && !payVisible);
  const lockRemaining = lock && now ? new Date(lock.expiresAt).getTime() - now.getTime() : null;
  const activeLock = lock && lockRemaining !== null && lockRemaining > 0 ? lock : null;
  const hasSelection = selection !== null && selection.hoursCount > 0;

  // Dirender ke <body>: leluhur yang sedang/pernah beranimasi (transform) akan menjadi
  // containing block bagi position: fixed, sehingga bar tidak menempel ke bawah layar.
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      data-testid="mobile-booking-bar"
      data-state={activeLock ? 'dikunci' : hasSelection ? 'dipilih' : 'kosong'}
      aria-hidden={!showBar}
      inert={!showBar}
      className={cn(
        'border-border bg-surface/95 fixed inset-x-0 bottom-0 z-40 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-header)] backdrop-blur-xs md:hidden',
        !reducedMotion && 'ease-out-expo transition-[transform,opacity] duration-200',
        showBar ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0',
      )}
    >
      <div className="flex min-h-[52px] items-center justify-between gap-3">
        {activeLock ? (
          <>
            <div className="min-w-0">
              {/* Tanpa aria-live: hitung mundur per detik terlalu ramai untuk pembaca layar */}
              <p className="text-muted text-[12px] font-medium">
                Slot dikunci <span className="sr-only">selama </span>
              </p>
              <p className="font-display text-ink text-[20px] font-extrabold tabular-nums">
                {formatCountdown(lockRemaining ?? 0)}
              </p>
            </div>
            <Link
              href={`/pembayaran?kode=${encodeURIComponent(activeLock.kode)}`}
              className={buttonVariants({ variant: 'primary', className: 'shrink-0' })}
            >
              Lanjut ke pembayaran
            </Link>
          </>
        ) : hasSelection ? (
          <>
            <div className="min-w-0">
              <p className="text-muted truncate text-[12px] font-medium">
                {selection.hoursCount} jam · {selection.courtName}
              </p>
              <p
                className="font-display text-ink text-[20px] font-extrabold"
                aria-live="polite"
                data-testid="mobile-bar-total"
              >
                Total {formatRupiah(selection.total)}
              </p>
            </div>
            <Button variant="primary" onClick={onPay} disabled={submitting} className="shrink-0">
              {submitting ? 'Mengunci slot...' : 'Lanjut bayar'}
            </Button>
          </>
        ) : (
          <>
            <div className="min-w-0">
              <p className="text-muted text-[12px] font-medium">Mulai dari · data contoh</p>
              <p className="font-display text-ink text-[17px] font-extrabold">
                {formatRupiah(startingPrice)}
                <span className="text-muted font-sans text-[12px] font-normal"> / jam</span>
              </p>
            </div>
            <Button variant="primary" onClick={onPickSchedule} className="shrink-0">
              Pilih jadwal
            </Button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
