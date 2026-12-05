'use client';

import { useEffect, useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { cn, formatRupiah } from '@/lib/format';

export interface MobileScheduleBarProps {
  startingPrice: number;
  targetElementId?: string;
}

/**
 * Bar bawah "Pilih jadwal · mulai Rp …" di HP setelah tombol atas melewati viewport (DESIGN.md §9.4).
 */
export function MobileScheduleBar({
  startingPrice,
  targetElementId = 'top-schedule-cta',
}: MobileScheduleBarProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [showBar, setShowBar] = useState(false);

  useEffect(() => {
    const target = document.getElementById(targetElementId);
    if (!target || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setShowBar(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0 },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [targetElementId]);

  return (
    <div
      aria-hidden={!showBar}
      className={cn(
        'border-border bg-surface/95 fixed inset-x-0 bottom-0 z-40 border-t px-4 py-3 shadow-[var(--shadow-header)] backdrop-blur-xs md:hidden',
        !reducedMotion && 'duration-fast ease-out-expo transition-[transform,opacity]',
        showBar ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-full opacity-0',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-muted text-[12px] font-medium">Mulai dari · data contoh</p>
          <p className="font-display text-ink text-[17px] font-extrabold">
            {formatRupiah(startingPrice)}
            <span className="text-muted font-sans text-[12px] font-normal"> / jam</span>
          </p>
        </div>
        <a
          href="#pilih-jadwal"
          tabIndex={showBar ? 0 : -1}
          className={buttonVariants({ variant: 'primary' })}
        >
          Pilih jadwal
        </a>
      </div>
    </div>
  );
}
