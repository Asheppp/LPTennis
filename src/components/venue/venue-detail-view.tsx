'use client';

import { Suspense, useEffect, useMemo, ViewTransition, type MouseEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  venueMediaTransitionName,
  venueTitleTransitionName,
} from '@/components/home/venue-directory';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  InfoIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { CourtSurfaceIllustration } from '@/components/venue/court-surface-illustration';
import { ShareVenueButton } from '@/components/venue/share-venue-button';
import { VenueBookingSection } from '@/components/venue/venue-booking-section';
import { VenueGallery } from '@/components/venue/venue-gallery';
import { VenueInfoCards } from '@/components/venue/venue-info-cards';
import { track } from '@/lib/analytics/klien';
import { cn, formatRupiah } from '@/lib/format';
import { homeReturnHref, markHomeRestore } from '@/lib/home-return';
import { formatSurfaceLabel } from '@/lib/pricing';
import { getVenueDetailBySlug } from '@/lib/store';
import { useClientNow, useDemoState } from '@/lib/store/hooks';
import { getWibTodayString } from '@/lib/timezone';
import type { VenueDetailData } from '@/lib/venues';

function ScheduleSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat jadwal" className="mt-10 grid gap-6 lg:grid-cols-12">
      <div className="rounded-card border-border bg-surface h-96 animate-pulse border lg:col-span-8" />
      <div className="rounded-card border-border bg-surface h-72 animate-pulse border lg:col-span-4" />
    </div>
  );
}

/** Membaca `?tanggal=&jam=` dari URL untuk preseleksi jadwal. */
function BookingSectionWithQuery({
  venue,
  todayStr,
}: {
  venue: VenueDetailData;
  todayStr: string;
}) {
  const searchParams = useSearchParams();
  const initialDate = searchParams.get('tanggal') ?? undefined;
  const parsedHour = Number.parseInt(searchParams.get('jam') ?? '', 10);
  return (
    <VenueBookingSection
      venue={venue}
      initialDate={initialDate}
      initialHour={Number.isNaN(parsedHour) ? null : parsedHour}
      todayStr={todayStr}
    />
  );
}

export interface VenueDetailViewProps {
  slug: string;
  /** Data venue saat build (tanpa jadwal), supaya info venue ikut di HTML statis. */
  initialVenue: VenueDetailData;
}

export function VenueDetailView({ slug, initialVenue }: VenueDetailViewProps) {
  const state = useDemoState();
  const now = useClientNow();
  const venue = useMemo(
    () => getVenueDetailBySlug(state, slug, now) ?? initialVenue,
    [state, slug, now, initialVenue],
  );
  const todayStr = now ? getWibTodayString(now) : null;

  useEffect(() => {
    track('venue_view', { venueId: venue.id, path: `/venue/${slug}` });
  }, [venue.id, slug]);

  const router = useRouter();

  // Kembali ke beranda dengan filter & posisi scroll sebelumnya, memakai transisi kebalikan
  // (kartu kembali mengecil ke posisinya). Tombol back browser tidak bisa dianimasikan oleh
  // React/Next, tapi filter & scroll tetap dipulihkan (lihat lib/home-return.ts).
  function handleBack(e: MouseEvent<HTMLAnchorElement>) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    markHomeRestore();
    router.push(homeReturnHref(), { scroll: false, transitionTypes: ['nav-back'] });
  }

  const isBookable = venue.bisaBooking && venue.terverifikasi;
  const mapsSearchUrl = venue.googlePlaceId
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.nama)}&query_place_id=${encodeURIComponent(venue.googlePlaceId)}`
    : `https://www.google.com/maps/dir/?api=1&destination=${venue.lat},${venue.lng}`;

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 pt-4 pb-12 sm:pt-6">
        <Link
          href="/#daftar-venue"
          onClick={handleBack}
          className="lp-venue-enter -ml-1 inline-flex min-h-[44px] items-center gap-1 px-1 text-[14px] font-semibold text-blue-600 underline-offset-2 hover:underline"
        >
          <ChevronLeftIcon className="h-4 w-4" />
          Kembali ke daftar venue
        </Link>

        {/* Langkah booking & breadcrumb (DESIGN.md §6.2 & PRD 4.4) */}
        <div className="lp-venue-enter border-border mt-1 flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[14px]">
            <Link href="/" className="font-medium text-blue-600 hover:underline">
              Semarang
            </Link>
            <ChevronRightIcon className="text-muted h-4 w-4" />
            <Link
              href={`/?area=${encodeURIComponent(venue.kecamatan)}#daftar-venue`}
              className="font-medium text-blue-600 hover:underline"
            >
              {venue.kecamatan}
            </Link>
            <ChevronRightIcon className="text-muted h-4 w-4" />
            <span className="text-ink font-semibold" aria-current="page">
              {venue.nama}
            </span>
          </nav>

          {isBookable ? (
            <p className="text-muted text-[13px] font-medium">
              <span className="text-ink font-semibold">1. Pilih jadwal</span> › 2. Data &amp; bayar
              › 3. E-tiket
            </p>
          ) : (
            <p className="text-muted text-[13px] font-medium">Informasi venue Semarang</p>
          )}
        </div>

        {/* Judul venue, alamat, tombol Bagikan & Pilih jadwal / Google Maps */}
        <div className="mt-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ViewTransition
                name={venueTitleTransitionName(venue.slug)}
                share="lp-morph-text"
                default="none"
              >
                <h1 className="font-display text-ink text-[32px] leading-tight font-extrabold tracking-[-0.5px] sm:text-[36px]">
                  {venue.nama}
                </h1>
              </ViewTransition>
              {venue.terverifikasi ? (
                <span className="lp-venue-enter rounded-pill text-navy-900 inline-flex items-center gap-1 bg-sky-100 px-3 py-1 text-[12px] font-semibold">
                  <ShieldCheckIcon className="h-4 w-4 text-blue-600" />
                  Mitra Terverifikasi
                </span>
              ) : (
                <span className="lp-venue-enter rounded-pill border-border bg-bg text-ink inline-flex items-center border px-3 py-1 text-[12px] font-semibold">
                  Belum bermitra
                </span>
              )}
              {venue.status === 'instansi' ? (
                <span className="lp-venue-enter rounded-pill text-navy-900 border border-sky-300 bg-sky-100 px-3 py-1 text-[12px] font-semibold">
                  Instansi
                </span>
              ) : null}
            </div>
            <p className="lp-venue-enter text-muted mt-1.5 text-[15px]">
              {venue.alamat}
              {venue.kodePos ? `, ${venue.kodePos}` : ''}
            </p>
            {isBookable && venue.startingPrice > 0 ? (
              <p className="lp-venue-enter text-ink mt-2 flex flex-wrap items-center gap-2 text-[15px]">
                <span>
                  Mulai{' '}
                  <span className="font-display font-extrabold">
                    {formatRupiah(venue.startingPrice)}
                  </span>{' '}
                  / jam
                </span>
                <span className="rounded-pill border-border bg-bg text-muted border px-2.5 py-0.5 text-[12px] font-semibold">
                  Data contoh
                </span>
              </p>
            ) : null}
          </div>

          <div className="lp-venue-enter flex flex-wrap items-center gap-2.5">
            <ShareVenueButton venueName={venue.nama} />
            {isBookable ? (
              <a
                id="top-schedule-cta"
                href="#pilih-jadwal"
                className={buttonVariants({ variant: 'primary' })}
              >
                Pilih jadwal
              </a>
            ) : (
              <a
                href={mapsSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: 'primary' })}
              >
                Buka di Google Maps
              </a>
            )}
          </div>
        </div>

        {venue.status === 'instansi' ? (
          <Card
            size="sm"
            className="lp-venue-enter mt-5 flex items-start gap-3 border-sky-300 bg-sky-100/70 p-4"
          >
            <InfoIcon className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
            <p className="text-navy-900 text-[14px] font-semibold">
              Lapangan milik instansi, akses bisa terbatas
            </p>
          </Card>
        ) : null}

        {/* Galeri foto atau ilustrasi permukaan */}
        <section
          aria-label={
            venue.photos.length > 0 ? 'Galeri foto venue' : 'Ilustrasi permukaan lapangan'
          }
          className="mt-6"
        >
          {venue.photos.length > 0 ? (
            <VenueGallery
              venueName={venue.nama}
              photos={venue.photos}
              primaryTransitionName={venueMediaTransitionName(venue.slug)}
            />
          ) : (
            <ViewTransition
              name={venueMediaTransitionName(venue.slug)}
              share="lp-morph"
              default="none"
            >
              <div>
                <CourtSurfaceIllustration tone={venue.surfaceTone} variant="banner" />
              </div>
            </ViewTransition>
          )}
        </section>

        {/* 4 Kartu Info */}
        <section
          aria-label="Informasi utama venue"
          className="lp-venue-enter lp-venue-enter-1 mt-6"
        >
          <VenueInfoCards venue={venue} />
        </section>

        {isBookable ? (
          <>
            {/* Fasilitas & Aturan Venue */}
            <section className="lp-venue-enter lp-venue-enter-2 mt-6 grid gap-6 lg:grid-cols-12">
              <Card size="lg" className="p-5 sm:p-6 lg:col-span-6">
                <h2 className="font-display text-ink text-[20px] font-bold">Fasilitas venue</h2>
                <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {venue.facilities.map((facility) => (
                    <li
                      key={facility.slug}
                      className="text-ink flex items-center gap-2.5 text-[14px]"
                    >
                      <span className="rounded-control inline-flex h-7 w-7 shrink-0 items-center justify-center bg-sky-100 text-blue-600">
                        <CheckIcon className="h-4 w-4" />
                      </span>
                      <span>{facility.nama}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card size="lg" className="p-5 sm:p-6 lg:col-span-6">
                <h2 className="font-display text-ink text-[20px] font-bold">
                  Aturan &amp; kebijakan venue
                </h2>
                <ul className="text-ink mt-4 space-y-2 text-[14px]">
                  {venue.aturanList.map((rule) => (
                    <li key={rule} className="flex items-start gap-2.5">
                      <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <span>{rule}</span>
                    </li>
                  ))}
                  <li className="flex items-start gap-2.5">
                    <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <span>
                      Batas reschedule: maksimal {venue.batasRescheduleJam} jam sebelum jadwal main.
                    </span>
                  </li>
                  {venue.kebijakanRefund ? (
                    <li className="flex items-start gap-2.5">
                      <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <span>{venue.kebijakanRefund}</span>
                    </li>
                  ) : null}
                </ul>

                {venue.terverifikasi && venue.kontakResmi ? (
                  <p className="border-border text-muted mt-5 border-t pt-4 text-[14px]">
                    Kontak pengelola resmi:{' '}
                    <span className="text-ink font-semibold">{venue.kontakResmi}</span>{' '}
                    <span className="text-[12px]">(contoh, bukan nomor asli)</span>
                  </p>
                ) : null}
              </Card>
            </section>

            {/* Pilih jadwal & checkout: dihitung di browser karena bergantung tanggal hari ini */}
            {todayStr && venue.scheduleDays.length > 0 ? (
              <Suspense fallback={<ScheduleSkeleton />}>
                <BookingSectionWithQuery venue={venue} todayStr={todayStr} />
              </Suspense>
            ) : (
              <ScheduleSkeleton />
            )}
          </>
        ) : (
          <section className="lp-venue-enter lp-venue-enter-2 mt-6 grid gap-6 lg:grid-cols-12">
            <Card size="lg" className="p-5 sm:p-6 lg:col-span-6">
              <h2 className="font-display text-ink text-[20px] font-bold">
                Informasi lapangan &amp; catatan
              </h2>
              {venue.ringkasanLapangan ? (
                <p className="text-ink mt-3 text-[15px] font-medium">{venue.ringkasanLapangan}</p>
              ) : null}
              {venue.courts.length > 0 ? (
                <ul className="mt-3 space-y-2 text-[14px]">
                  {venue.courts.map((court) => (
                    <li key={court.id} className="text-ink flex items-center gap-2.5">
                      <span className="rounded-control inline-flex h-7 w-7 shrink-0 items-center justify-center bg-sky-100 text-blue-600">
                        <CheckIcon className="h-4 w-4" />
                      </span>
                      <span>
                        {court.nama} — {formatSurfaceLabel(court.permukaan)} ·{' '}
                        {court.indoor ? 'Indoor' : 'Outdoor'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {venue.catatan ? (
                <div className="border-border bg-bg mt-4 rounded-[var(--radius-card-sm)] border p-4">
                  <p className="text-muted text-[12px] font-semibold tracking-wide uppercase">
                    Catatan lokasi
                  </p>
                  <p className="text-ink mt-1 text-[14px] leading-relaxed">{venue.catatan}</p>
                </div>
              ) : (
                <p className="text-muted mt-3 text-[14px]">
                  Belum ada catatan tambahan untuk lokasi ini.
                </p>
              )}
            </Card>

            <Card
              size="lg"
              id="pilih-jadwal"
              className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-6"
            >
              <div>
                <h2 className="font-display text-ink text-[20px] font-bold">
                  Booking online belum tersedia
                </h2>
                <p className="text-muted mt-3 text-[15px] leading-relaxed">
                  Venue ini belum bergabung dengan LP Tennis, jadi belum bisa dibooking online.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link href="/daftar-venue" className={buttonVariants({ variant: 'primary' })}>
                  Pemilik venue ini? Ajukan pendaftaran
                </Link>
                <a
                  href={mapsSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center px-1 text-[15px] font-semibold text-blue-600 underline-offset-2 hover:underline"
                >
                  Lihat rute di Google Maps
                </a>
              </div>
            </Card>
          </section>
        )}
      </main>
      {/* Di HP, footer diberi ruang setinggi bar bawah supaya tidak tertutup */}
      <SiteFooter className={cn(isBookable && 'lp-pad-mobile-bar')} />
    </>
  );
}
