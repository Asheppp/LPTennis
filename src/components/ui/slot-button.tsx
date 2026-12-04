import type { ButtonHTMLAttributes } from 'react';
import { cn, formatJam, formatRupiah } from '@/lib/format';

export type SlotStatus = 'empty' | 'prime' | 'selected' | 'booked';

export interface SlotButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  hour: number;
  price: number;
  status: SlotStatus;
}

/**
 * Komponen tombol slot jam sesuai DESIGN.md bagian 4 & 5.
 * Status: kosong (putih + garis #93A7C0), prime time (slot-prime), dipilih (navy-900), terisi (slot-booked + coret).
 */
export function SlotButton({ hour, price, status, className, ...props }: SlotButtonProps) {
  const jamLabel = formatJam(hour);
  const priceLabel = formatRupiah(price);
  const isBooked = status === 'booked';
  const isSelected = status === 'selected';
  const isPrime = status === 'prime';

  const statusText = isBooked
    ? 'Terisi'
    : isSelected
      ? 'Dipilih'
      : isPrime
        ? 'Jam sibuk tersedia'
        : 'Kosong';

  return (
    <button
      type="button"
      disabled={isBooked}
      aria-pressed={!isBooked ? isSelected : undefined}
      aria-label={`Jam ${jamLabel}, ${priceLabel}, ${statusText}`}
      className={cn(
        'rounded-control duration-fast ease-out-expo flex min-h-[56px] w-full flex-col items-start justify-center border px-3 py-2 text-left transition-colors',
        isBooked &&
          'border-border bg-slot-booked text-muted cursor-not-allowed line-through opacity-85',
        isSelected && 'border-navy-900 bg-navy-900 text-surface cursor-pointer',
        isPrime && 'border-slot-empty-border bg-slot-prime text-ink hover:bg-bg cursor-pointer',
        status === 'empty' &&
          'border-slot-empty-border bg-surface text-ink hover:border-navy-600 hover:bg-bg cursor-pointer',
        className,
      )}
      {...props}
    >
      <span className="flex w-full items-center justify-between gap-1 text-[14px] font-bold">
        <span>{jamLabel}</span>
        {isPrime ? (
          <span className="rounded-pill bg-surface/75 text-ink px-1.5 py-0.5 text-[10px] font-semibold">
            Prime
          </span>
        ) : null}
      </span>
      <span
        className={cn(
          'mt-0.5 text-[12px] font-medium',
          isSelected ? 'text-muted-dark' : 'text-muted',
        )}
      >
        {isBooked ? 'Terisi' : priceLabel}
      </span>
    </button>
  );
}
