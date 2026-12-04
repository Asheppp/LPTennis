'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { LpLogo } from '@/components/brand/lp-logo';
import { buttonVariants } from '@/components/ui/button';
import { CloseIcon, MenuIcon } from '@/components/ui/icons';
import { cn } from '@/lib/format';

export interface SiteHeaderProps {
  /** 'solid' untuk halaman internal, 'transparent' untuk overlay di atas hero beranda */
  mode?: 'solid' | 'transparent';
  className?: string;
}

const NAV_LINKS = [
  { label: 'Cari Lapangan', href: '/#daftar-venue' },
  { label: 'Cara Booking', href: '/#cara-booking' },
  { label: 'Untuk Pemilik Lapangan', href: '/#untuk-mitra' },
];

/**
 * Header situs sesuai DESIGN.md bagian 6.1.
 * Mengandung logo, menu utama, tombol Masuk & Daftar, serta menu responsif di layar sempit.
 */
export function SiteHeader({ mode = 'solid', className }: SiteHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header
      className={cn(
        'dark-surface duration-fast ease-out-expo sticky top-0 z-40 w-full transition-colors',
        mode === 'solid' ? 'bg-navy-900 shadow-[var(--shadow-header)]' : 'bg-transparent',
        className,
      )}
    >
      <div className="lp-container flex min-h-[76px] items-center justify-between gap-4 py-3">
        <Link
          href="/"
          aria-label="LP Tennis, beranda"
          className="rounded-control inline-flex min-h-[44px] items-center"
        >
          <LpLogo tone="dark" size="header" />
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-control text-muted-dark duration-fast hover:text-surface inline-flex min-h-[44px] items-center px-3.5 py-2 text-[14px] font-semibold transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <Link href="/masuk" className={buttonVariants({ variant: 'secondary', surface: 'dark' })}>
            Masuk
          </Link>
          <Link href="/daftar" className={buttonVariants({ variant: 'primary', surface: 'dark' })}>
            Daftar
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-panel"
          aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          className="rounded-control border-muted-dark/40 text-surface duration-fast hover:bg-navy-700 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border transition-colors lg:hidden"
        >
          {mobileOpen ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen ? (
        <div
          id="mobile-nav-panel"
          className="border-navy-600 bg-navy-900 border-t px-4 pt-3 pb-5 lg:hidden"
        >
          <nav aria-label="Navigasi seluler" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-control text-surface hover:bg-navy-700 inline-flex min-h-[44px] items-center px-3 py-2 text-[15px] font-semibold"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="border-navy-600 mt-3 flex flex-col gap-2 border-t pt-3 sm:flex-row">
            <Link
              href="/masuk"
              onClick={() => setMobileOpen(false)}
              className={buttonVariants({
                variant: 'secondary',
                surface: 'dark',
                fullWidth: true,
              })}
            >
              Masuk
            </Link>
            <Link
              href="/daftar"
              onClick={() => setMobileOpen(false)}
              className={buttonVariants({
                variant: 'primary',
                surface: 'dark',
                fullWidth: true,
              })}
            >
              Daftar
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
