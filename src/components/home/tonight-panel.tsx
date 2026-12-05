'use client';

import Link from 'next/link';
import { ClockIcon, MapPinIcon } from '@/components/ui/icons';
import { useUserLocation } from '@/hooks/use-user-location';
import { formatJam, formatRupiah } from '@/lib/format';
import { formatDistanceKm, haversineDistanceKm } from '@/lib/geo';
import { venueHref } from '@/lib/store';
import type { TonightVenueSlot } from '@/lib/venues';

export interface TonightPanelProps {
  todayStr: string;
  venues: TonightVenueSlot[];
}

/**
 * Panel "Masih kosong malam ini" tepat di bawah hero (DESIGN.md §6.1 #3 & PRD F-04).
 */
export function TonightPanel({ todayStr, venues }: TonightPanelProps) {
  const { lat, lng, source } = useUserLocation(true);

  const sortedVenues = [...venues]
    .map((v) => ({
      ...v,
      liveDistanceKm: haversineDistanceKm(lat, lng, v.lat, v.lng),
    }))
    .sort((a, b) => a.liveDistanceKm - b.liveDistanceKm)
    .slice(0, 4);

  return (
    <section
      id="malam-ini"
      aria-labelledby="malam-ini-heading"
      className="dark-surface border-navy-600 bg-navy-900 text-surface border-t py-8"
    >
      <div className="lp-container">
        <div className="rounded-card-lg border-navy-600 bg-navy-700 border p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-2 text-[13px] font-semibold tracking-[1.5px] text-sky-300 uppercase">
                <ClockIcon className="h-4 w-4" />
                Jadwal Langsung Hari Ini
              </p>
              <h2
                id="malam-ini-heading"
                className="font-display text-surface mt-1 text-[22px] font-extrabold sm:text-[26px]"
              >
                Masih kosong malam ini
              </h2>
            </div>
            <p className="text-muted-dark text-[13px]">
              {source === 'gps'
                ? 'Diurutkan dari lokasi kamu saat ini'
                : 'Diurutkan dari pusat Kota Semarang · Klik jam untuk langsung pilih'}
            </p>
          </div>

          {sortedVenues.length === 0 ? (
            <p className="text-muted-dark mt-4 text-[14px]">
              Semua slot malam ini sudah terisi. Silakan cek jadwal besok di daftar venue di bawah.
            </p>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {sortedVenues.map((venue) => (
                <div
                  key={venue.venueId}
                  className="rounded-card-sm border-navy-600 bg-navy-900/75 flex flex-col justify-between border p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={venueHref(venue.slug, { tanggal: todayStr })}
                        className="font-display text-surface text-[17px] font-bold hover:text-sky-300"
                      >
                        {venue.nama}
                      </Link>
                      <span className="text-muted-dark inline-flex shrink-0 items-center gap-1 text-[12px]">
                        <MapPinIcon className="h-3.5 w-3.5 text-sky-300" />
                        {formatDistanceKm(venue.liveDistanceKm)}
                        {source !== 'gps' ? (
                          <span className="sr-only"> dari pusat kota</span>
                        ) : null}
                      </span>
                    </div>
                    <p className="text-muted-dark mt-0.5 text-[13px]">
                      {venue.kecamatan} · mulai {formatRupiah(venue.startingTonightPrice)}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {venue.availableTonightHours.map((hour) => (
                      <Link
                        key={hour}
                        href={venueHref(
                          venue.slug,
                          { tanggal: todayStr, jam: hour },
                          'pilih-jadwal',
                        )}
                        className="rounded-control bg-navy-700 duration-fast hover:text-navy-900 inline-flex min-h-[44px] items-center border border-sky-300/40 px-3 py-1.5 text-[13px] font-bold text-sky-300 transition-colors hover:bg-sky-300"
                      >
                        {formatJam(hour)}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
