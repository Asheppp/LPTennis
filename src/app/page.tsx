import Link from 'next/link';
import { HeroSearchForm } from '@/components/home/hero-search-form';
import { HowItWorksSection } from '@/components/home/how-it-works';
import { PartnerCtaSection } from '@/components/home/partner-cta';
import { TonightPanel } from '@/components/home/tonight-panel';
import { VenueDirectory } from '@/components/home/venue-directory';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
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

  const primarySlide = heroSlides[0];
  const totalSlides = heroSlides.length;

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="flex-1">
        {/* Hero versi statis Tahap 2 (slide pertama + form cari) */}
        <section
          aria-label="Venue unggulan Semarang"
          className="dark-surface bg-navy-900 text-surface relative flex min-h-[540px] flex-col justify-end overflow-hidden"
        >
          {primarySlide ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={primarySlide.imageHeroUrl}
                alt={primarySlide.imageHeroAlt}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="from-navy-900 via-navy-900/65 to-navy-900/25 absolute inset-0 bg-gradient-to-t"
              />
            </>
          ) : null}

          <div className="lp-container relative z-10 flex flex-col gap-8 pt-16 pb-8">
            {primarySlide ? (
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div className="max-w-2xl">
                  <p className="text-muted-dark text-[14px] font-semibold tracking-[2px] uppercase">
                    {primarySlide.label}
                  </p>
                  <h1 className="font-display text-surface mt-2 text-[36px] leading-none font-extrabold sm:text-[48px] lg:text-[72px]">
                    {primarySlide.nama}
                  </h1>
                  <p className="text-muted-dark mt-3 text-[16px]">{primarySlide.description}</p>
                  <div className="mt-5 flex flex-wrap items-center gap-4">
                    <Link
                      href={`/venue/${primarySlide.slug}`}
                      className={buttonVariants({ variant: 'primary', surface: 'dark' })}
                    >
                      Lihat jadwal
                    </Link>
                    <span className="font-display text-surface text-[15px] font-bold">
                      01{' '}
                      <span className="text-muted-dark font-normal">
                        / {String(totalSlides).padStart(2, '0')}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-w-2xl">
                <p className="text-muted-dark text-[14px] font-semibold tracking-[2px] uppercase">
                  Kota Semarang
                </p>
                <h1 className="font-display text-surface mt-2 text-[36px] leading-none font-extrabold sm:text-[48px]">
                  Booking lapangan tenis di Semarang
                </h1>
              </div>
            )}

            <HeroSearchForm
              kecamatans={metadata.kecamatans}
              dateOptions={dateOptions}
              todayStr={todayStr}
              initialFilters={filters}
            />
          </div>
        </section>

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
