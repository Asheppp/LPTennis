'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LpLogo } from '@/components/brand/lp-logo';
import { cn } from '@/lib/format';
import { keluarAction } from '@/app/masuk/actions';
import { muatSesi } from '@/lib/auth/sesi-klien';
import type { VenueMitra } from '@/lib/mitra/data';
import { TAB_MITRA, type TabMitra } from '@/lib/mitra/tab';

export { TAB_MITRA };
export type { TabMitra };

export interface PropsDashboardMitra {
  nama: string;
  venues: VenueMitra[];
  venue: VenueMitra;
  tab: TabMitra;
  tanggal: string;
  dari: string;
  sampai: string;
  children: ReactNode;
}

export function DashboardMitra({
  nama,
  venues,
  venue,
  tab,
  tanggal,
  dari,
  sampai,
  children,
}: PropsDashboardMitra) {
  const router = useRouter();

  function href(perubahan: Partial<{ tab: string; venue: string; tanggal: string }> = {}): string {
    const p = new URLSearchParams();
    p.set('venue', perubahan.venue ?? venue.id);
    p.set('tab', perubahan.tab ?? tab);
    const tabTujuan = perubahan.tab ?? tab;
    if (tabTujuan === 'jadwal') {
      p.set('tanggal', perubahan.tanggal ?? tanggal);
    } else {
      p.set('dari', dari);
      p.set('sampai', sampai);
    }
    return `/mitra?${p.toString()}`;
  }

  async function handleLogout() {
    await keluarAction();
    await muatSesi(true);
    router.push('/');
    router.refresh();
  }

  return (
    <div className="bg-bg flex min-h-dvh flex-col lg:flex-row">
      <aside className="dark-surface bg-navy-900 text-surface order-2 flex w-full shrink-0 flex-col justify-between p-5 lg:order-1 lg:min-h-dvh lg:w-64">
        <div>
          <Link href="/" className="inline-flex min-h-[44px] items-center">
            <LpLogo tone="dark" size="dashboard" />
          </Link>

          {venues.length > 1 ? (
            <div className="mt-6">
              <label
                htmlFor="mitra-venue-select"
                className="text-muted-dark block text-[12px] font-semibold tracking-wide uppercase"
              >
                Venue dikelola
              </label>
              <select
                id="mitra-venue-select"
                value={venue.id}
                onChange={(e) => router.push(href({ venue: e.target.value, tab: 'jadwal' }))}
                className="rounded-control border-navy-600 bg-navy-700 text-surface mt-1.5 min-h-[44px] w-full border px-3 text-[14px] font-semibold"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nama}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <nav aria-label="Menu dashboard mitra" className="mt-6 flex flex-col gap-1">
            {TAB_MITRA.map((item) => {
              const aktif = tab === item.id;
              return (
                <Link
                  key={item.id}
                  href={href({ tab: item.id })}
                  aria-current={aktif ? 'page' : undefined}
                  className={cn(
                    'rounded-control duration-fast flex min-h-[44px] w-full items-center px-3.5 text-[14px] font-semibold transition-colors',
                    aktif
                      ? 'text-navy-900 bg-sky-300 font-bold'
                      : 'text-muted-dark hover:bg-navy-700 hover:text-surface',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-navy-600 mt-8 border-t pt-4">
          <p className="text-surface text-[13px] font-semibold">{nama}</p>
          <p className="text-muted-dark text-[12px]">Mitra pengelola</p>
          <div className="mt-3 flex gap-2">
            <Link
              href={`/venue/${venue.slug}`}
              className="rounded-control border-navy-600 text-muted-dark hover:bg-navy-700 hover:text-surface inline-flex min-h-[44px] flex-1 items-center justify-center border px-3 text-[13px] font-semibold"
            >
              Lihat venue
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-control border-navy-600 text-muted-dark hover:bg-navy-700 hover:text-surface inline-flex min-h-[44px] cursor-pointer items-center justify-center border px-3 text-[13px] font-semibold"
            >
              Keluar
            </button>
          </div>
        </div>
      </aside>

      <main id="main-content" className="order-1 min-w-0 flex-1 p-4 sm:p-6 lg:order-2 lg:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-blue-600">
              Dashboard Mitra · {venue.kecamatan}
            </p>
            <h1 className="font-display text-ink mt-1 text-[26px] font-extrabold sm:text-[32px]">
              {venue.nama}
            </h1>
          </div>
        </div>
        <div className="mt-6">{children}</div>
      </main>
    </div>
  );
}
