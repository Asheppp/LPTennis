'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { cn } from '@/lib/format';

export interface RevealOnScrollProps {
  children: ReactNode;
  delayMs?: number;
  className?: string;
  /** Langsung tampil tanpa animasi (mis. saat kembali ke beranda dan scroll dipulihkan). */
  instant?: boolean;
}

/**
 * Mengungkap elemen sekali saja saat >= 15% masuk viewport (DESIGN.md §9.4).
 * Hanya menganimasikan `opacity` dan `transform`, dan langsung tampil jika reduced motion aktif.
 */
export function RevealOnScroll({
  children,
  delayMs = 0,
  className,
  instant = false,
}: RevealOnScrollProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = usePrefersReducedMotion() || instant;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (reducedMotion) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      const id = window.requestAnimationFrame(() => setVisible(true));
      return () => window.cancelAnimationFrame(id);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio >= 0.15) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.15 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion]);

  const isShown = reducedMotion || visible;
  const cappedDelay = Math.min(delayMs, 300);

  return (
    <div
      ref={ref}
      style={
        !reducedMotion && cappedDelay > 0 ? { transitionDelay: `${cappedDelay}ms` } : undefined
      }
      className={cn(
        !reducedMotion && 'duration-base ease-out-expo transition-[opacity,transform]',
        isShown ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0',
        className,
      )}
    >
      {children}
    </div>
  );
}
