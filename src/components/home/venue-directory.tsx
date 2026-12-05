'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { RevealOnScroll } from '@/components/motion/reveal-on-scroll';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip, TagChip } from '@/components/ui/chip';
import { CarIcon, ClockIcon, MapPinIcon, NavigationIcon } from '@/components/ui/icons';
import { Select } from '@/components/ui/input';
import { useUserLocation } from '@/hooks/use-user-location';
import { CourtSurfaceIllustration } from '@/components/venue/court-surface-illustration';
import { formatRupiah } from '@/lib/format';
import { formatDistanceKm, haversineDistanceKm, SEMARANG_CENTER } from '@/lib/geo';
import { formatWibDateLabel } from '@/lib/timezone';
import {
  buildVenueSearchQuery,
  type CourtTypeFilter,
  type VenueListItem,
  type VenueSearchFilters,
  type VenueSortOption,
} from '@/lib/venues';
import { venueHref, type CourtSurface } from '@/lib/store';

export interface VenueDirectoryProps {
  venues: VenueListItem[];
  kecamatans: string[];
  filters: VenueSearchFilters;
  todayStr: string;
}

const FACILITY_QUICK_FILTERS = [
  { slug: 'parkir-mobil', label: 'Parkir Mobil' },
  { slug: 'shower', label: 'Shower' },
  { slug: 'lampu-malam', label: 'Lampu Malam' },
  { slug: 'sewa-raket', label: 'Sewa Raket & Bola' },
];

/**
 * Bagian daftar venue dengan filter & urutan tersimpan di URL (PRD F-01..F-04, DESIGN.md §6.1).
 */
export function VenueDirectory({ venues, kecamatans, filters, todayStr }: VenueDirectoryProps) {
  const router = useRouter();
  const location = useUserLocation(true);

  function updateFilters(patch: Partial<VenueSearchFilters>) {
    const next: VenueSearchFilters = { ...filters, ...patch };
    const qs = buildVenueSearchQuery(next, todayStr);
    router.replace(qs ? `/?${qs}#daftar-venue` : '/#daftar-venue', { scroll: false });
  }

  function toggleFacility(slug: string) {
    const exists = filters.fasilitas.includes(slug);
    const nextFacilities = exists
      ? filters.fasilitas.filter((item) => item !== slug)
      : [...filters.fasilitas, slug];
    updateFilters({ fasilitas: nextFacilities });
  }

  function resetAllFilters() {
    router.replace('/#daftar-venue', { scroll: false });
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
  const hasActiveFilters =
    Boolean(filters.area) ||
    filters.permukaan !== 'all' ||
    filters.tipe !== 'all' ||
    filters.fasilitas.length > 0 ||
    filters.jam !== null ||
    filters.tanggal !== todayStr ||
    !filters.hanyaBooking;

  return (
    <section
      id="daftar-venue"
      aria-labelledby="daftar-venue-heading"
      className="lp-container py-16"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="daftar-venue-heading"
            className="font-display text-ink text-[30px] leading-tight font-extrabold tracking-[-0.5px] sm:text-[36px]"
          >
            Venue tenis di Semarang
          </h2>
          <p className="text-muted mt-1.5 text-[15px]">
            {filters.hanyaBooking ? (
              <>
                Menampilkan {venuesWithLiveDistance.length} venue bisa dibooking untuk{' '}
                <span className="text-ink font-semibold">{dateInfo.fullLabel}</span>
                {filters.jam !== null
                  ? ` · jam ${String(filters.jam).padStart(2, '0')}.00 WIB`
                  : ''}
                .
              </>
            ) : (
              <>
                Menampilkan {venuesWithLiveDistance.length} venue di Semarang ({bookableCount} bisa
                dibooking online).
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={location.requestLocation}
            disabled={location.loading}
          >
            <NavigationIcon className="h-4 w-4 text-blue-600" />
            {location.loading
              ? 'Mencari lokasi...'
              : location.source === 'gps'
                ? 'Lokasi aktif'
                : 'Hitung jarak dari lokasi saya'}
          </Button>
          {location.source === 'denied' ? (
            <span className="text-muted text-[12px]">
              Izin lokasi ditolak, memakai patokan {SEMARANG_CENTER.label}.
            </span>
          ) : null}
        </div>
      </div>

      {/* Chip Kecamatan */}
      <div role="group" aria-label="Filter kecamatan" className="mt-6 flex flex-wrap gap-2">
        <Chip active={filters.area === ''} onClick={() => updateFilters({ area: '' })}>
          Semua Area
        </Chip>
        {kecamatans.map((kec) => (
          <Chip
            key={kec}
            active={filters.area.toLowerCase() === kec.toLowerCase()}
            onClick={() => updateFilters({ area: filters.area === kec ? '' : kec })}
          >
            {kec}
          </Chip>
        ))}
      </div>

      {/* Toolbar filter permukaan, tipe, fasilitas, urutan */}
      <Card size="sm" className="mt-4 p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <Select
            name="filter-permukaan"
            label="Permukaan"
            value={filters.permukaan}
            onChange={(e) => updateFilters({ permukaan: e.target.value as CourtSurface | 'all' })}
          >
            <option value="all">Semua permukaan</option>
            <option value="hard_court">Hard Court</option>
            <option value="clay">Clay</option>
            <option value="rumput_sintetis">Rumput Sintetis</option>
          </Select>

          <Select
            name="filter-tipe"
            label="Indoor / Outdoor"
            value={filters.tipe}
            onChange={(e) => updateFilters({ tipe: e.target.value as CourtTypeFilter })}
          >
            <option value="all">Indoor &amp; Outdoor</option>
            <option value="indoor">Indoor saja</option>
            <option value="outdoor">Outdoor saja</option>
          </Select>

          <Select
            name="filter-urut"
            label="Urutkan"
            value={filters.urut}
            onChange={(e) => updateFilters({ urut: e.target.value as VenueSortOption })}
          >
            <option value="terdekat">Terdekat</option>
            <option value="harga_terendah">Harga terendah</option>
            <option value="slot_terbanyak">Slot kosong terbanyak</option>
          </Select>
        </div>

        <div className="border-border mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filter ketersediaan booking"
            >
              <Chip
                active={filters.hanyaBooking}
                onClick={() => updateFilters({ hanyaBooking: !filters.hanyaBooking })}
              >
                Hanya yang bisa dibooking
              </Chip>
            </div>

            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filter fasilitas"
            >
              <span className="text-muted text-[13px] font-semibold">Fasilitas:</span>
              {FACILITY_QUICK_FILTERS.map((fac) => (
                <Chip
                  key={fac.slug}
                  active={filters.fasilitas.includes(fac.slug)}
                  onClick={() => toggleFacility(fac.slug)}
                >
                  {fac.label}
                </Chip>
              ))}
            </div>
          </div>

          {hasActiveFilters ? (
            <Button variant="ghost" onClick={resetAllFilters}>
              Reset semua filter
            </Button>
          ) : null}
        </div>
      </Card>

      {/* Grid Kartu Venue */}
      {venuesWithLiveDistance.length === 0 ? (
        <Card className="mt-6 p-8 text-center">
          <h3 className="font-display text-ink text-[20px] font-bold">
            Tidak ada venue yang cocok dengan filter ini
          </h3>
          <p className="text-muted mt-2 text-[15px]">
            Coba ganti kecamatan, pilih tanggal lain, atau hapus sebagian filter fasilitas.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {filters.hanyaBooking ? (
              <Button variant="primary" onClick={() => updateFilters({ hanyaBooking: false })}>
                Tampilkan juga venue belum bermitra
              </Button>
            ) : null}
            <Button
              variant={filters.hanyaBooking ? 'secondary' : 'primary'}
              onClick={resetAllFilters}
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

            return (
              <RevealOnScroll key={venue.id} delayMs={Math.min(index, 5) * 60} className="flex">
                <Card size="lg" className="flex w-full flex-col overflow-hidden">
                  <div className="bg-navy-900 relative h-[140px] w-full overflow-hidden">
                    {venue.coverPhotoUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={venue.coverPhotoUrl}
                        alt={venue.coverPhotoAlt}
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

                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-ink text-[19px] leading-snug font-bold">
                          <Link href={detailHref} className="hover:text-blue-600">
                            {venue.nama}
                          </Link>
                        </h3>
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
                            className={buttonVariants({ variant: 'secondary' })}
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
