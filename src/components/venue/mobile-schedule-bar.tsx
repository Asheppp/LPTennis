'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { cn, formatRupiah } from '@/lib/format';

/** Ringkasan pilihan yang sama persis dengan kartu "Ringkasan booking". */
export interface MobileBarSelection {
  durasi: number;
  courtName: string;
  /** Perkiraan total dari ringkasan (sewa + tambahan). Total final dihitung server. */
  perkiraan: number;
}

export interface MobileScheduleBarProps {
  startingPrice: number;
  selection: MobileBarSelection | null;
  submitting: boolean;
  /** Aksi yang sama dengan tombol "Booking Sekarang" di ringkasan. */
  onBook: () => void;
  onPickSchedule: () => void;
  /** Bar baru muncul setelah tombol atas ini lewat dari layar (DESIGN.md §9.4). */
  topCtaId?: string;
  /** Bar disembunyikan selama tombol booking di ringkasan terlihat. */
  submitButtonId: string;
  /** Booking online belum aktif (mode prototipe): hanya tombol lihat jadwal. */
  bookingNonaktif?: boolean;
}

/** Tinggi bar (tanpa safe area), dipakai untuk padding bawah halaman. */
export const MOBILE_BAR_HEIGHT_PX = 76;

/**
 * Bar bawah HP (PROMPT-BOOKING-WA bagian 3): belum memilih → "Mulai dari Rp X / jam" + Pilih
 * jadwal; sudah memilih → "{durasi} jam · Perkiraan Rp Y" + Booking Sekarang. Disembunyikan saat
 * tombol booking di ringkasan terlihat, supaya tidak ada dua tombol yang sama sekaligus.
 */
export function MobileScheduleBar({
  startingPrice,
  selection,
  submitting,
  onBook,
  onPickSchedule,
  topCtaId = 'top-schedule-cta',
  submitButtonId,
  bookingNonaktif = false,
}: MobileScheduleBarProps) {
  const reducedMotion = usePrefersReducedMotion();
  const noObserver = typeof IntersectionObserver === 'undefined';
  const [pastTopCta, setPastTopCta] = useState(false);
  const [submitVisible, setSubmitVisible] = useState(false);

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

    const submit = document.getElementById(submitButtonId);
    if (submit) {
      const observer = new IntersectionObserver(([entry]) => {
        if (entry) setSubmitVisible(entry.isIntersecting);
      });
      observer.observe(submit);
      observers.push(observer);
    }

    return () => observers.forEach((o) => o.disconnect());
  }, [topCtaId, submitButtonId]);

  const showBar = noObserver || (pastTopCta && !submitVisible);
  const hasSelection = selection !== null && !bookingNonaktif;

  // Dirender ke <body>: leluhur yang sedang/pernah beranimasi (transform) akan menjadi
  // containing block bagi position: fixed, sehingga bar tidak menempel ke bawah layar.
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      data-testid="mobile-booking-bar"
      data-state={hasSelection ? 'dipilih' : 'kosong'}
      aria-hidden={!showBar}
      inert={!showBar}
      className={cn(
        'border-border bg-surface/95 fixed inset-x-0 bottom-0 z-40 border-t px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-header)] backdrop-blur-xs md:hidden',
        !reducedMotion && 'ease-out-expo transition-[transform,opacity] duration-200',
        showBar ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0',
      )}
    >
      <div className="flex min-h-[52px] items-center justify-between gap-3">
        {hasSelection ? (
          <>
            <div className="min-w-0">
              <p className="text-muted truncate text-[12px] font-medium">
                {selection.durasi} jam · {selection.courtName}
              </p>
              <p
                className="font-display text-ink text-[19px] font-extrabold"
                aria-live="polite"
                data-testid="mobile-bar-total"
              >
                Perkiraan {formatRupiah(selection.perkiraan)}
              </p>
            </div>
            <Button variant="primary" onClick={onBook} disabled={submitting} className="shrink-0">
              {submitting ? 'Mengirim...' : 'Booking Sekarang'}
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
