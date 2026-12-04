import type { ButtonHTMLAttributes, HTMLAttributes } from 'react';
import { cn } from '@/lib/format';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

/**
 * Chip filter interaktif berbentuk pil (DESIGN.md §4 & §5).
 * Target sentuh minimal 44 px.
 */
export function Chip({
  active = false,
  type = 'button',
  className,
  children,
  ...props
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={active}
      className={cn(
        'rounded-pill duration-fast ease-out-expo inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 border px-4 py-2 text-[14px] font-semibold transition-colors',
        active
          ? 'border-navy-900 bg-navy-900 text-surface'
          : 'border-border-strong bg-surface text-ink hover:bg-bg',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export interface TagChipProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'accent';
}

/**
 * Chip statis (non-interaktif) untuk label fasilitas pada kartu venue.
 */
export function TagChip({ tone = 'neutral', className, children, ...props }: TagChipProps) {
  return (
    <span
      className={cn(
        'rounded-pill inline-flex items-center border px-2.5 py-1 text-[12px] font-medium',
        tone === 'accent'
          ? 'text-navy-900 border-sky-300 bg-sky-100'
          : 'border-border bg-bg text-muted',
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
