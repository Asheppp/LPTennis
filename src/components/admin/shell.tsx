'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LpLogo } from '@/components/brand/lp-logo';
import { CloseIcon, MenuIcon } from '@/components/ui/icons';
import { keluarAction } from '@/app/masuk/actions';
import { muatSesi } from '@/lib/auth/sesi-klien';
import { cn } from '@/lib/format';

export interface BadgeSidebar {
  antrian: number;
  antrianMendesak: boolean;
  pengajuan: number;
  refund: number;
}

interface ItemMenu {
  href: string;
  label: string;
  badge?: keyof Omit<BadgeSidebar, 'antrianMendesak'>;
}

/** `pemantau`: grup yang juga tampil untuk peran pemantau (hanya baca, tanpa data pribadi). */
const MENU: Array<{ grup: string; item: ItemMenu[]; pemantau?: boolean }> = [
  { grup: 'Ringkasan', pemantau: true, item: [{ href: '/admin', label: 'Ringkasan' }] },
  {
    grup: 'Rekap',
    pemantau: true,
    item: [
      { href: '/admin/pengunjung', label: 'Pengunjung' },
      { href: '/admin/pemesan', label: 'Pemesan' },
      { href: '/admin/laporan', label: 'Laporan bulanan' },
    ],
  },
  {
    grup: 'Operasional',
    item: [
      { href: '/admin/antrian', label: 'Antrian konfirmasi', badge: 'antrian' },
      { href: '/admin/venue', label: 'Venue' },
      { href: '/admin/pengajuan', label: 'Pengajuan venue', badge: 'pengajuan' },
      { href: '/admin/booking', label: 'Booking' },
      { href: '/admin/pembayaran', label: 'Pembayaran & refund', badge: 'refund' },
      { href: '/admin/akun', label: 'Akun & mitra' },
    ],
  },
  {
    grup: 'Lainnya',
    item: [
      { href: '/admin/log', label: 'Log aktivitas' },
      { href: '/admin/pengaturan', label: 'Pengaturan' },
    ],
  },
];

function aktif(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin' || pathname === '/admin/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Kerangka panel admin (DESIGN-ADMIN §2): sidebar navy 248 px, laci di bawah 1024 px. */
export function AdminShell({
  nama,
  peran,
  badge,
  children,
}: {
  nama: string;
  peran: string;
  badge: BadgeSidebar;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? '/admin';
  const router = useRouter();
  const [laciTerbuka, setLaciTerbuka] = useState(false);

  async function keluar() {
    await keluarAction();
    await muatSesi(true);
    router.push('/');
    router.refresh();
  }

  const sidebar = (
    <nav aria-label="Menu admin" className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <Link href="/admin" className="inline-flex items-center gap-2" onClick={() => setLaciTerbuka(false)}>
          <LpLogo tone="dark" size="dashboard" />
          <span className="text-muted-dark text-[12px] font-semibold tracking-wide uppercase">
            Admin
          </span>
        </Link>
        <button
          type="button"
          className="text-muted-dark inline-flex h-11 w-11 items-center justify-center rounded-full lg:hidden"
          onClick={() => setLaciTerbuka(false)}
          aria-label="Tutup menu"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {MENU.filter((g) => peran === 'admin' || g.pemantau).map((g) => (
          <div key={g.grup} className="mt-4 first:mt-1">
            <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-[1px] text-[#7F93AE] uppercase">
              {g.grup}
            </p>
            <ul className="space-y-0.5">
              {g.item.map((m) => {
                const jumlah = m.badge ? badge[m.badge] : 0;
                const sedangAktif = aktif(pathname, m.href);
                const mendesak = m.badge === 'antrian' && badge.antrianMendesak;
                return (
                  <li key={m.href}>
                    <Link
                      href={m.href}
                      onClick={() => setLaciTerbuka(false)}
                      aria-current={sedangAktif ? 'page' : undefined}
                      className={cn(
                        'flex min-h-[40px] items-center justify-between rounded-[8px] border-l-[3px] px-3 text-[14px] font-medium transition-colors duration-[120ms]',
                        sedangAktif
                          ? 'border-sky-300 bg-navy-700 text-white'
                          : 'text-muted-dark border-transparent hover:bg-white/5 hover:text-white',
                      )}
                    >
                      <span>{m.label}</span>
                      {jumlah > 0 ? (
                        <span
                          className={cn(
                            'rounded-pill min-w-[22px] px-1.5 py-0.5 text-center text-[11px] font-bold tabular-nums',
                            mendesak ? 'bg-[#B91C1C] text-white' : 'bg-sky-300 text-navy-900',
                          )}
                          aria-label={`${jumlah} menunggu${mendesak ? ', ada yang hampir lewat batas' : ''}`}
                        >
                          {jumlah}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10 px-5 py-4 text-[13px]">
        <div className="flex items-center gap-3">
          <span className="bg-navy-700 inline-flex h-9 w-9 items-center justify-center rounded-full text-[14px] font-bold text-white">
            {nama.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-white">{nama}</p>
            <p className="text-muted-dark capitalize">{peran}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-1">
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-dark inline-flex min-h-[36px] items-center hover:text-white"
          >
            Lihat website ↗
          </Link>
          {peran === 'admin' ? (
            <Link href="/mitra" className="text-muted-dark inline-flex min-h-[36px] items-center hover:text-white">
              Dashboard Mitra
            </Link>
          ) : null}
          <button
            type="button"
            onClick={keluar}
            className="text-muted-dark inline-flex min-h-[36px] items-center text-left hover:text-white"
          >
            Keluar
          </button>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="bg-bg min-h-dvh lg:flex">
      <aside className="bg-navy-900 sticky top-0 hidden h-dvh w-[248px] shrink-0 lg:block print:hidden">
        {sidebar}
      </aside>

      {laciTerbuka ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu admin">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Tutup menu"
            onClick={() => setLaciTerbuka(false)}
          />
          <div className="bg-navy-900 absolute inset-y-0 left-0 w-[280px] max-w-[85vw]">{sidebar}</div>
        </div>
      ) : null}

      <div className="min-w-0 flex-1">
        <div className="bg-navy-900 flex items-center gap-2 px-3 py-2 lg:hidden print:hidden">
          <button
            type="button"
            onClick={() => setLaciTerbuka(true)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-white"
            aria-label="Buka menu admin"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <span className="text-[14px] font-semibold text-white">LP Tennis Admin</span>
          {badge.antrian > 0 ? (
            <Link
              href="/admin/antrian"
              className={cn(
                'rounded-pill ml-auto px-2.5 py-1 text-[12px] font-bold',
                badge.antrianMendesak ? 'bg-[#B91C1C] text-white' : 'bg-sky-300 text-navy-900',
              )}
            >
              {badge.antrian} antrian
            </Link>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}
