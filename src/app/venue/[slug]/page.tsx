import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CheckIcon, ChevronRightIcon, InfoIcon, ShieldCheckIcon } from '@/components/ui/icons';
import { MobileScheduleBar } from '@/components/venue/mobile-schedule-bar';
import { ShareVenueButton } from '@/components/venue/share-venue-button';
import { VenueBookingSection } from '@/components/venue/venue-booking-section';
import { VenueGallery } from '@/components/venue/venue-gallery';
import { VenueInfoCards } from '@/components/venue/venue-info-cards';
import { getWibTodayString } from '@/lib/timezone';
import { getVenueDetailBySlug } from '@/lib/venues';

export const dynamic = 'force-dynamic';

interface VenuePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: VenuePageProps): Promise<Metadata> {
  const { slug } = await params;
  const venue = await getVenueDetailBySlug(slug);
  if (!venue) {
    return { title: 'Venue tidak ditemukan — LP Tennis' };
  }
  return {
    title: `${venue.nama} (${venue.kecamatan}) — LP Tennis`,
    description: `Cek foto, fasilitas, jarak, dan jadwal kosong lapangan tenis di ${venue.nama}, ${venue.alamat}.`,
  };
}

export default async function VenueDetailPage({ params, searchParams }: VenuePageProps) {
  const { slug } = await params;
  const rawQuery = await searchParams;
  const venue = await getVenueDetailBySlug(slug);

  if (!venue) {
    notFound();
  }

  const todayStr = getWibTodayString();
  const initialDate = typeof rawQuery.tanggal === 'string' ? rawQuery.tanggal : undefined;
  const parsedHour =
    typeof rawQuery.jam === 'string' ? Number.parseInt(rawQuery.jam, 10) : Number.NaN;
  const initialHour = !Number.isNaN(parsedHour) ? parsedHour : null;

  const minStartingPrice = venue.scheduleDays.reduce((minDay, day) => {
    const dayMin = day.courts.reduce((minCourt, court) => {
      const slotMin = court.slots.reduce((m, s) => Math.min(m, s.price), Number.POSITIVE_INFINITY);
      return Math.min(minCourt, slotMin);
    }, Number.POSITIVE_INFINITY);
    return Math.min(minDay, dayMin);
  }, Number.POSITIVE_INFINITY);

  return (
    <>
      <SiteHeader mode="solid" />
      <main
        id="main-content"
        className="lp-container lp-anim-page-enter flex-1 py-8 pb-24 sm:py-10 md:pb-10"
      >
        {/* Langkah booking & breadcrumb (DESIGN.md §6.2 & PRD 4.4) */}
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b pb-4">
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

          <p className="text-muted text-[13px] font-medium">
            <span className="text-ink font-semibold">1. Pilih jadwal</span> › 2. Data &amp; bayar ›
            3. E-tiket
          </p>
        </div>

        {/* Judul venue, alamat, tombol Bagikan & Pilih jadwal */}
        <div className="mt-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-ink text-[32px] leading-tight font-extrabold tracking-[-0.5px] sm:text-[36px]">
                {venue.nama}
              </h1>
              {venue.terverifikasi ? (
                <span className="rounded-pill text-navy-900 inline-flex items-center gap-1 bg-sky-100 px-3 py-1 text-[12px] font-semibold">
                  <ShieldCheckIcon className="h-4 w-4 text-blue-600" />
                  Mitra Terverifikasi
                </span>
              ) : null}
            </div>
            <p className="text-muted mt-1.5 text-[15px]">{venue.alamat}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ShareVenueButton venueName={venue.nama} />
            <a
              id="top-schedule-cta"
              href="#pilih-jadwal"
              className={buttonVariants({ variant: 'primary' })}
            >
              Pilih jadwal
            </a>
          </div>
        </div>

        {/* Galeri foto */}
        <section aria-label="Galeri foto venue" className="mt-6">
          <VenueGallery venueName={venue.nama} photos={venue.photos} />
        </section>

        {/* 4 Kartu Info */}
        <section aria-label="Informasi utama venue" className="mt-6">
          <VenueInfoCards venue={venue} />
        </section>

        {/* Fasilitas & Aturan Venue */}
        <section className="mt-6 grid gap-6 lg:grid-cols-12">
          <Card size="lg" className="p-5 sm:p-6 lg:col-span-6">
            <h2 className="font-display text-ink text-[20px] font-bold">Fasilitas venue</h2>
            <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {venue.facilities.map((facility) => (
                <li key={facility.slug} className="text-ink flex items-center gap-2.5 text-[14px]">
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
              <div className="border-border mt-5 border-t pt-4">
                <a
                  href={`https://wa.me/${venue.kontakResmi}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: 'secondary' })}
                >
                  Hubungi pengelola resmi (WhatsApp)
                </a>
              </div>
            ) : null}
          </Card>
        </section>

        {/* Pilih jadwal & checkout */}
        <VenueBookingSection
          venue={venue}
          initialDate={initialDate}
          initialHour={initialHour}
          todayStr={todayStr}
        />
      </main>
      <MobileScheduleBar
        startingPrice={minStartingPrice < Number.POSITIVE_INFINITY ? minStartingPrice : 100000}
      />
      <SiteFooter />
    </>
  );
}
