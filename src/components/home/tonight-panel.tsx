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
                {/* Titik "langsung" berwarna amber sebagai aksen hangat di atas panel navy */}
                <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                  <span className="bg-status-wait absolute inline-flex h-full w-full rounded-full opacity-60 motion-safe:animate-ping" />
                  <span className="bg-status-wait relative inline-flex h-2.5 w-2.5 rounded-full" />
                </span>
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
                  className="light-surface rounded-card-sm bg-surface text-ink border-t-status-wait flex flex-col justify-between border-t-4 p-4 shadow-[0_8px_24px_rgba(4,16,36,0.35)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={venueHref(venue.slug, { tanggal: todayStr })}
                        className="font-display text-ink text-[17px] font-bold hover:text-blue-500"
                      >
                        {venue.nama}
                      </Link>
                      <span className="text-navy-700 inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[12px] font-semibold">
                        <MapPinIcon className="h-3.5 w-3.5 text-blue-500" />
                        {formatDistanceKm(venue.liveDistanceKm)}
                        {source !== 'gps' ? (
                          <span className="sr-only"> dari pusat kota</span>
                        ) : null}
                      </span>
                    </div>
                    <p className="text-muted mt-1 text-[13px]">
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
                        className="rounded-control text-navy-900 duration-fast hover:bg-navy-900 hover:text-surface inline-flex min-h-[44px] items-center border border-transparent bg-sky-100 px-3 py-1.5 text-[13px] font-bold transition-colors active:scale-[0.98]"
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
