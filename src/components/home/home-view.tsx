'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { HeroTimedCards } from '@/components/home/hero-timed-cards';
import { HowItWorksSection } from '@/components/home/how-it-works';
import { PartnerCtaSection } from '@/components/home/partner-cta';
import { TonightPanel } from '@/components/home/tonight-panel';
import { VenueDirectory } from '@/components/home/venue-directory';
import {
  getFilterMetadata,
  getHeroFeaturedVenues,
  getSemarangVenueCounts,
  getTonightAvailableVenues,
  queryVenuesWithAvailability,
} from '@/lib/store';
import { useClientNow, useDemoState } from '@/lib/store/hooks';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';
import {
  parseVenueSearchParams,
  searchParamsToRecord,
  type VenueSearchFilters,
} from '@/lib/venues';
import type { DemoState } from '@/lib/store';

/** Membaca query URL. Dipisah dalam Suspense supaya hero tetap ikut di HTML statis. */
function SearchParamsListener({ onChange }: { onChange: (query: string) => void }) {
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  useEffect(() => {
    onChange(query);
  }, [query, onChange]);
  return null;
}

/**
 * Daftar venue membaca query langsung dari `useSearchParams` (bukan lewat efek), supaya saat
 * kembali dari halaman venue kartu sudah ada di render pertama: transisi elemen bersama dan
 * pemulihan scroll butuh kartu itu di commit yang sama dengan navigasi.
 */
function DirectorySection({ state, now }: { state: DemoState; now: Date }) {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.toString();
  // Filter disimpan di state lokal supaya UI langsung berubah. URL ditulis dengan History API;
  // perubahan URL dari luar (form hero, navigasi back) tetap diikuti lewat `urlQuery`.
  const [query, setQuery] = useState(urlQuery);
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    setQuery(urlQuery);
  }
  const handleQueryChange = useCallback((next: string) => {
    setQuery(next);
    window.history.replaceState(null, '', next ? `/?${next}` : '/');
  }, []);
  const todayStr = getWibTodayString(now);
  const filters = useMemo(
    () => parseVenueSearchParams(searchParamsToRecord(new URLSearchParams(query)), todayStr),
    [query, todayStr],
  );
  const metadata = useMemo(() => getFilterMetadata(state), [state]);
  const venues = useMemo(
    () => queryVenuesWithAvailability(state, filters, now),
    [state, filters, now],
  );
  const countResults = useCallback(
    (next: VenueSearchFilters) => queryVenuesWithAvailability(state, next, now).length,
    [state, now],
  );

  return (
    <VenueDirectory
      venues={venues}
      kecamatans={metadata.kecamatans}
      facilities={metadata.facilities}
      filters={filters}
      todayStr={todayStr}
      countResults={countResults}
      onQueryChange={handleQueryChange}
    />
  );
}

function DirectorySkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat daftar venue" className="lp-container py-16">
      <div className="rounded-control bg-border h-8 w-64 animate-pulse" />
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-card-lg border-border bg-surface h-80 animate-pulse border"
          />
        ))}
      </div>
    </div>
  );
}

export interface HomeViewProps {
  defaultHeroImageUrl: string | null;
}

/**
 * Beranda. Hero dirender saat build dari data venue; daftar venue dan panel "malam ini"
 * dihitung di browser karena bergantung pada tanggal hari ini dan perubahan di localStorage.
 */
export function HomeView({ defaultHeroImageUrl }: HomeViewProps) {
  const state = useDemoState();
  const now = useClientNow();
  const [query, setQuery] = useState<string | null>(null);

  const todayStr = now ? getWibTodayString(now) : null;
  const dateOptions = useMemo(
    () =>
      todayStr ? Array.from({ length: 7 }, (_, idx) => addDaysToWibDateString(todayStr, idx)) : [],
    [todayStr],
  );
  const filters = useMemo(
    () =>
      todayStr !== null && query !== null
        ? parseVenueSearchParams(searchParamsToRecord(new URLSearchParams(query)), todayStr)
        : null,
    [todayStr, query],
  );

  const heroSlides = useMemo(() => getHeroFeaturedVenues(state), [state]);
  const metadata = useMemo(() => getFilterMetadata(state), [state]);
  const counts = useMemo(() => getSemarangVenueCounts(state), [state]);
  const tonight = useMemo(() => (now ? getTonightAvailableVenues(state, now) : null), [state, now]);

  return (
    <main id="main-content" className="flex-1">
      <Suspense fallback={null}>
        <SearchParamsListener onChange={setQuery} />
      </Suspense>

      <HeroTimedCards
        slides={heroSlides}
        kecamatans={metadata.kecamatans}
        dateOptions={dateOptions}
        todayStr={filters ? todayStr : null}
        initialFilters={filters}
        searchFormKey={filters ? `${todayStr}|${query}` : 'memuat'}
        fallbackCounts={counts}
        defaultHeroImageUrl={defaultHeroImageUrl}
      />

      {tonight ? <TonightPanel todayStr={tonight.todayStr} venues={tonight.venues} /> : null}

      {now ? (
        <Suspense fallback={<DirectorySkeleton />}>
          <DirectorySection state={state} now={now} />
        </Suspense>
      ) : (
        <DirectorySkeleton />
      )}

      <HowItWorksSection />
      <PartnerCtaSection />
    </main>
  );
}
