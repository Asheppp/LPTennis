import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/format';

/** danger: tindakan yang tidak bisa dibatalkan (DESIGN-ADMIN 5.7), mis. membatalkan booking. */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSurface = 'light' | 'dark';

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  surface?: ButtonSurface;
  fullWidth?: boolean;
  className?: string;
}

/**
 * Menghasilkan class tombol sesuai DESIGN.md bagian 4 & 5.
 * Menjamin target sentuh minimal 44 px dan kontras teks >= 4.5:1. Saat ditekan mengecil ke
 * 0,98 dalam 120 ms supaya ketukan terasa langsung direspons.
 */
export function buttonVariants({
  variant = 'primary',
  surface = 'light',
  fullWidth = false,
  className,
}: ButtonStyleOptions = {}): string {
  const base =
    'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control px-5 py-2.5 text-[15px] leading-none transition-[color,background-color,border-color,transform] duration-fast ease-out-expo active:scale-[0.98] active:duration-[120ms] cursor-pointer disabled:active:scale-100 disabled:cursor-not-allowed disabled:opacity-50';

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      surface === 'dark'
        ? 'bg-sky-300 text-navy-900 font-bold hover:bg-sky-100'
        : 'bg-navy-900 text-surface font-bold hover:bg-navy-700',
    secondary:
      surface === 'dark'
        ? 'border border-muted-dark/50 bg-transparent text-surface font-semibold hover:bg-navy-700'
        : 'border border-border-strong bg-surface text-ink font-semibold hover:bg-bg',
    danger: 'bg-danger text-surface font-bold hover:bg-danger/90',
    ghost:
      surface === 'dark'
        ? 'bg-transparent text-muted-dark font-semibold hover:bg-navy-700 hover:text-surface'
        : 'bg-transparent text-muted font-semibold hover:bg-bg hover:text-ink',
  };

  return cn(base, variantClasses[variant], fullWidth && 'w-full', className);
}

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: ButtonVariant;
  surface?: ButtonSurface;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  surface = 'light',
  fullWidth = false,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonVariants({ variant, surface, fullWidth, className })}
      {...props}
    >
      {children}
    </button>
  );
}
