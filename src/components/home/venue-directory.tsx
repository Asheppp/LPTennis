'use client';

import { useLayoutEffect, useMemo, useState, ViewTransition } from 'react';
import Link from 'next/link';
import { VenueFilters, defaultFilters, type FacilityOption } from '@/components/home/venue-filters';
import { RevealOnScroll } from '@/components/motion/reveal-on-scroll';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TagChip } from '@/components/ui/chip';
import { CarIcon, ClockIcon, MapPinIcon, NavigationIcon } from '@/components/ui/icons';
import { useUserLocation } from '@/hooks/use-user-location';
import { CourtSurfaceIllustration } from '@/components/venue/court-surface-illustration';
import { track } from '@/lib/analytics/klien';
import { cn, formatRupiah } from '@/lib/format';
import { formatDistanceKm, haversineDistanceKm, SEMARANG_CENTER } from '@/lib/geo';
import {
  clearHomeRestore,
  HOME_RESTORED_EVENT,
  peekHomeRestore,
  rememberHomePosition,
} from '@/lib/home-return';
import { formatWibDateLabel } from '@/lib/timezone';
import { buildVenueSearchQuery, type VenueListItem, type VenueSearchFilters } from '@/lib/venues';
import { venueHref } from '@/lib/store';

export interface VenueDirectoryProps {
  venues: VenueListItem[];
  kecamatans: string[];
  facilities: FacilityOption[];
  filters: VenueSearchFilters;
  todayStr: string;
  /** Jumlah hasil untuk filter lain (tombol "Tampilkan {n} venue" di sheet filter). */
  countResults: (filters: VenueSearchFilters) => number;
  /** Terapkan filter baru (query tanpa `?`); pemanggil memperbarui state dan URL. */
  onQueryChange: (query: string) => void;
}

/** Nama view transition bersama kartu venue ↔ halaman venue (unik per slug). */
export function venueMediaTransitionName(slug: string) {
  return `venue-media-${slug}`;
}
export function venueTitleTransitionName(slug: string) {
  return `venue-title-${slug}`;
}

/**
 * Bagian daftar venue dengan filter & urutan tersimpan di URL (PRD F-01..F-04, DESIGN.md §6.1).
 */
export function VenueDirectory({
  venues,
  kecamatans,
  facilities,
  filters,
  todayStr,
  countResults,
  onQueryChange,
}: VenueDirectoryProps) {
  const location = useUserLocation(true);
  const query = buildVenueSearchQuery(filters, todayStr);

  // Kembali dari halaman venue: kartu langsung tampil (tanpa reveal) dan scroll dipulihkan
  // sebelum browser menggambar, supaya tidak ada lompatan terlihat.
  const [restoreY] = useState(() => peekHomeRestore(query));
  useLayoutEffect(() => {
    if (restoreY === null) return;
    window.scrollTo({ top: restoreY, behavior: 'instant' });
    clearHomeRestore();
    window.dispatchEvent(new Event(HOME_RESTORED_EVENT));
  }, [restoreY]);

  function applyFilters(next: VenueSearchFilters) {
    track('filter_apply', {
      properti: {
        kecamatan: next.area || null,
        tanggal: next.tanggal,
        jam: next.jam,
        urut: next.urut,
        hanyaBooking: next.hanyaBooking,
        fasilitas: next.fasilitas.join(','),
      },
    });
    onQueryChange(buildVenueSearchQuery(next, todayStr));
  }

  const venuesWithLiveDistance = useMemo(() => {
    const mapped = venues.map((venue) => ({
      ...venue,
      liveDistanceKm: haversineDistanceKm(location.lat, location.lng, venue.lat, venue.lng),
    }));

    if (filters.urut === 'terdekat') {
      mapped.sort((a, b) => a.liveDistanceKm - b.liveDistanceKm);
    }
    return mapped;
  }, [venues, location.lat, location.lng, filters.urut]);

  const dateInfo = formatWibDateLabel(filters.tanggal, todayStr);
  const bookableCount = venuesWithLiveDistance.filter(
    (v) => v.bisaBooking && v.terverifikasi,
  ).length;

  return (
    <section
      id="daftar-venue"
      aria-labelledby="daftar-venue-heading"
      className="lp-container py-16"
    >
      <div>
        <h2
          id="daftar-venue-heading"
          className="font-display text-ink text-[30px] leading-tight font-extrabold tracking-[-0.5px] sm:text-[36px]"
        >
          Venue tenis di Semarang
        </h2>
        <p className="text-muted mt-1.5 text-[15px]" aria-live="polite">
          {filters.hanyaBooking ? (
            <>
              Menampilkan {venuesWithLiveDistance.length} venue bisa dibooking untuk{' '}
              <span className="text-ink font-semibold">{dateInfo.fullLabel}</span>
              {filters.jam !== null ? ` · jam ${String(filters.jam).padStart(2, '0')}.00 WIB` : ''}.
            </>
          ) : (
            <>
              Menampilkan {venuesWithLiveDistance.length} venue di Semarang ({bookableCount} bisa
              dibooking online).
            </>
          )}
        </p>
        {/* Aksi sekunder sebagai tautan teks, bukan tombol (satu tombol utama per bagian) */}
        <p className="text-muted flex flex-wrap items-center gap-x-2 text-[13px]">
          <button
            type="button"
            onClick={location.requestLocation}
            disabled={location.loading}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 font-semibold text-blue-600 underline-offset-2 hover:underline disabled:cursor-wait disabled:opacity-60"
          >
            <NavigationIcon className="h-4 w-4" />
            {location.loading
              ? 'Mencari lokasi...'
              : location.source === 'gps'
                ? 'Jarak dari lokasi kamu'
                : 'Hitung jarak dari lokasi saya'}
          </button>
          {location.source === 'denied' ? (
            <span>Izin lokasi ditolak, memakai patokan {SEMARANG_CENTER.label}.</span>
          ) : null}
        </p>
      </div>

      <VenueFilters
        filters={filters}
        todayStr={todayStr}
        kecamatans={kecamatans}
        facilities={facilities}
        onChange={applyFilters}
        countResults={countResults}
      />

      {/* Grid Kartu Venue */}
      {venuesWithLiveDistance.length === 0 ? (
        <Card className="mt-6 p-8 text-center">
          <h3 className="font-display text-ink text-[20px] font-bold">
            Tidak ada venue yang cocok dengan filter ini
          </h3>
          <p className="text-muted mt-2 text-[15px]">
            Coba ganti kecamatan, pilih tanggal lain, atau hapus sebagian filter fasilitas.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {filters.hanyaBooking ? (
              <Button
                variant="primary"
                onClick={() => applyFilters({ ...filters, hanyaBooking: false })}
              >
                Tampilkan juga venue belum bermitra
              </Button>
            ) : null}
            <Button
              variant={filters.hanyaBooking ? 'secondary' : 'primary'}
              onClick={() => applyFilters(defaultFilters(todayStr, filters.urut))}
            >
              Reset filter
            </Button>
          </div>
        </Card>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {venuesWithLiveDistance.map((venue, index) => {
            const isBookable = venue.bisaBooking && venue.terverifikasi;
            const detailHref =
              isBookable && (filters.tanggal !== todayStr || filters.jam !== null)
                ? venueHref(venue.slug, { tanggal: filters.tanggal, jam: filters.jam })
                : venueHref(venue.slug);
            const remember = () => rememberHomePosition(query);

            return (
              <RevealOnScroll
                key={venue.id}
                delayMs={Math.min(index, 5) * 60}
                instant={restoreY !== null}
                className="flex"
              >
                {/* Ditekan: kartu mengecil 0,98 dalam 120 ms (tautan di dalamnya :active) */}
                <Card
                  size="lg"
                  data-testid="venue-card"
                  className="ease-out-expo flex w-full flex-col overflow-hidden transition-transform duration-[120ms] has-[a:active]:scale-[0.98]"
                >
                  <ViewTransition
                    name={venueMediaTransitionName(venue.slug)}
                    share="lp-morph"
                    default="none"
                  >
                    <div className="bg-navy-900 relative h-[140px] w-full overflow-hidden">
                      {venue.coverPhotoUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={venue.coverPhotoUrl}
                          alt={venue.coverPhotoAlt}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <CourtSurfaceIllustration tone={venue.surfaceTone} variant="card" />
                      )}
                      <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                        <span className="rounded-pill bg-navy-900/85 text-surface inline-flex items-center px-3 py-1 text-[12px] font-semibold">
                          {venue.kecamatan}
                        </span>
                        {isBookable ? (
                          <span className="rounded-pill bg-navy-900/80 text-muted-dark inline-flex items-center px-2.5 py-1 text-[12px] font-medium">
                            {venue.photoCount} foto
                          </span>
                        ) : (
                          <span className="rounded-pill bg-navy-900/85 text-surface inline-flex items-center px-2.5 py-1 text-[12px] font-semibold">
                            Belum bermitra
                          </span>
                        )}
                      </div>
                    </div>
                  </ViewTransition>

                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <ViewTransition
                          name={venueTitleTransitionName(venue.slug)}
                          share="lp-morph"
                          default="none"
                        >
                          <h3 className="font-display text-ink text-[19px] leading-snug font-bold">
                            <Link
                              href={detailHref}
                              onClick={remember}
                              className="hover:text-blue-600"
                            >
                              {venue.nama}
                            </Link>
                          </h3>
                        </ViewTransition>
                        <span className="text-muted inline-flex shrink-0 items-center gap-1 text-[13px] font-medium">
                          <MapPinIcon className="h-3.5 w-3.5 text-blue-600" />
                          {formatDistanceKm(venue.distanceKm)}
                          {location.source !== 'gps' ? (
                            <span className="text-[12px] font-normal">dari pusat kota</span>
                          ) : null}
                        </span>
                      </div>
                      <p className="text-muted mt-1 text-[14px]">{venue.courtsSummary}</p>
                    </div>

                    <div className="text-muted flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px]">
                      {venue.parkirMobil > 0 || venue.parkirMotor > 0 || isBookable ? (
                        <span className="inline-flex items-center gap-1.5">
                          <CarIcon className="h-4 w-4 text-blue-600" />
                          {venue.parkirMobil} mobil · {venue.parkirMotor} motor
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1.5">
                        <ClockIcon className="h-4 w-4 text-blue-600" />
                        {venue.jamBuka !== null && venue.jamTutup !== null
                          ? `${String(venue.jamBuka).padStart(2, '0')}.00 – ${String(venue.jamTutup).padStart(2, '0')}.00`
                          : 'Jam buka belum tersedia'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {!isBookable && venue.status === 'instansi' ? (
                        <TagChip tone="accent">Instansi</TagChip>
                      ) : null}
                      {venue.facilities.slice(0, 3).map((fac) => (
                        <TagChip key={fac.slug}>{fac.nama}</TagChip>
                      ))}
                    </div>

                    <div className="border-border mt-auto flex items-center justify-between gap-3 border-t pt-3">
                      {isBookable ? (
                        <>
                          <div>
                            <p className="text-muted text-[12px] font-medium">
                              {venue.availableSlotsCount > 0
                                ? `${venue.availableSlotsCount} slot kosong ${dateInfo.isToday ? 'hari ini' : dateInfo.shortDate}`
                                : 'Jadwal penuh pada tanggal ini'}
                            </p>
                            <p className="font-display text-ink text-[19px] font-extrabold">
                              {formatRupiah(venue.startingPrice)}
                              <span className="text-muted font-sans text-[13px] font-normal">
                                {' '}
                                / jam
                              </span>
                            </p>
                            <p className="text-muted text-[11px] font-medium">Data contoh</p>
                          </div>
                          <Link
                            href={detailHref}
                            onClick={remember}
                            className={buttonVariants({ variant: 'primary' })}
                          >
                            Lihat jadwal
                          </Link>
                        </>
                      ) : (
                        <>
                          <p className="text-muted text-[13px] font-medium">
                            {venue.status === 'instansi'
                              ? 'Lapangan instansi · Info lokasi'
                              : 'Info lokasi & lapangan'}
                          </p>
                          <Link
                            href={detailHref}
                            onClick={remember}
                            className={cn(buttonVariants({ variant: 'secondary' }))}
                          >
                            Lihat info
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </Card>
              </RevealOnScroll>
            );
          })}
        </div>
      )}
    </section>
  );
}
