import { HeroTimedCards } from '@/components/home/hero-timed-cards';
import { HowItWorksSection } from '@/components/home/how-it-works';
import { PartnerCtaSection } from '@/components/home/partner-cta';
import { TonightPanel } from '@/components/home/tonight-panel';
import { VenueDirectory } from '@/components/home/venue-directory';
import { SiteFooter } from '@/components/layout/site-footer';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';
import {
  getFilterMetadata,
  getHeroFeaturedVenues,
  getTonightAvailableVenues,
  parseVenueSearchParams,
  queryVenuesWithAvailability,
} from '@/lib/venues';

export const dynamic = 'force-dynamic';

interface HomePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const rawParams = await searchParams;
  const filters = parseVenueSearchParams(rawParams);
  const todayStr = getWibTodayString();
  const dateOptions = Array.from({ length: 7 }, (_, idx) => addDaysToWibDateString(todayStr, idx));

  const [heroSlides, tonightData, metadata, venues] = await Promise.all([
    getHeroFeaturedVenues(),
    getTonightAvailableVenues(),
    getFilterMetadata(),
    queryVenuesWithAvailability(filters),
  ]);

  return (
    <>
      <main id="main-content" className="flex-1">
        <HeroTimedCards
          slides={heroSlides}
          kecamatans={metadata.kecamatans}
          dateOptions={dateOptions}
          todayStr={todayStr}
          initialFilters={filters}
        />

        <TonightPanel todayStr={tonightData.todayStr} venues={tonightData.venues} />

        <VenueDirectory
          venues={venues}
          kecamatans={metadata.kecamatans}
          filters={filters}
          todayStr={todayStr}
        />

        <HowItWorksSection />
        <PartnerCtaSection />
      </main>
      <SiteFooter />
    </>
  );
}
