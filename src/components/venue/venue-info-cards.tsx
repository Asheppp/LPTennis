'use client';

import { Card } from '@/components/ui/card';
import { CarIcon, ClockIcon, LayersIcon, MapPinIcon } from '@/components/ui/icons';
import { useUserLocation } from '@/hooks/use-user-location';
import { formatJam } from '@/lib/format';
import {
  estimateTravelMinutes,
  formatDistanceKm,
  haversineDistanceKm,
  SEMARANG_CENTER,
} from '@/lib/geo';
import { formatSurfaceLabel } from '@/lib/pricing';
import type { VenueDetailData } from '@/lib/venues';

export interface VenueInfoCardsProps {
  venue: VenueDetailData;
}

/**
 * 4 kartu info venue (jarak + geolocation fallback, parkir, jam buka, lapangan)
 * sesuai PRD 4.4 dan DESIGN.md §5 & §6.2.
 */
export function VenueInfoCards({ venue }: VenueInfoCardsProps) {
  const location = useUserLocation(true);
  const km = haversineDistanceKm(location.lat, location.lng, venue.lat, venue.lng);
  const { motorMin, carMin } = estimateTravelMinutes(km);

  const isBookable = venue.bisaBooking && venue.terverifikasi;
  const surfaceSummary = Array.from(
    new Set(venue.courts.map((c) => formatSurfaceLabel(c.permukaan))),
  ).join(', ');
  const indoorCount = venue.courts.filter((c) => c.indoor).length;
  const outdoorCount = venue.courts.length - indoorCount;
  const envSummary = [
    indoorCount > 0 ? `${indoorCount} Indoor` : null,
    outdoorCount > 0 ? `${outdoorCount} Outdoor` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const mapsUrl = venue.googlePlaceId
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.nama)}&query_place_id=${encodeURIComponent(venue.googlePlaceId)}`
    : `https://www.google.com/maps/dir/?api=1&destination=${venue.lat},${venue.lng}`;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Card size="sm" className="flex flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted text-[13px] font-medium">Jarak</span>
            <MapPinIcon className="h-4 w-4 text-blue-600" />
          </div>
          <p className="font-display text-ink mt-1.5 text-[17px] font-bold">
            {formatDistanceKm(km)}
          </p>
          <p className="text-muted mt-1 text-[13px]">
            ± {motorMin} mnt motor · ± {carMin} mnt mobil
          </p>
          <p className="text-muted mt-0.5 text-[12px]">
            {location.source === 'gps'
              ? 'Dari lokasi kamu saat ini'
              : `Dari pusat kota (${SEMARANG_CENTER.label})`}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-[13px] font-semibold">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-navy-900 text-blue-600 underline underline-offset-2"
          >
            {venue.googlePlaceId ? 'Buka di Google Maps' : 'Petunjuk arah'}
          </a>
          {location.source !== 'gps' ? (
            <button
              type="button"
              onClick={location.requestLocation}
              disabled={location.loading}
              className="hover:text-navy-900 cursor-pointer text-blue-600 underline underline-offset-2 disabled:opacity-50"
            >
              {location.loading ? 'Mencari...' : 'Pakai lokasi saya'}
            </button>
          ) : null}
        </div>
      </Card>

      <Card size="sm" className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted text-[13px] font-medium">Parkir</span>
          <CarIcon className="h-4 w-4 text-blue-600" />
        </div>
        <p className="font-display text-ink mt-1.5 text-[17px] font-bold">
          {!isBookable && venue.parkirMobil === 0 && venue.parkirMotor === 0
            ? 'Belum terdata'
            : `${venue.parkirMobil} mobil · ${venue.parkirMotor} motor`}
        </p>
        <p className="text-muted mt-1 text-[13px]">
          {venue.parkirCatatan ??
            (!isBookable && venue.parkirMobil === 0 && venue.parkirMotor === 0
              ? 'Kapasitas parkir belum dicatat di direktori.'
              : 'Area parkir tersedia di lokasi venue.')}
        </p>
      </Card>

      <Card size="sm" className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted text-[13px] font-medium">Jam buka</span>
          <ClockIcon className="h-4 w-4 text-blue-600" />
        </div>
        <p className="font-display text-ink mt-1.5 text-[17px] font-bold">
          {venue.jamBuka !== null && venue.jamTutup !== null
            ? `${formatJam(venue.jamBuka)} – ${formatJam(venue.jamTutup)} WIB`
            : 'Jam buka belum tersedia'}
        </p>
        <p className="text-muted mt-1 text-[13px]">
          {venue.jamBuka !== null && venue.jamTutup !== null
            ? venue.jamLampu
              ? `Lampu menyala ${venue.jamLampu}`
              : isBookable
                ? 'Lampu malam tersedia'
                : 'Jam operasional venue'
            : 'Cek informasi terbaru di Google Maps'}
        </p>
      </Card>

      <Card size="sm" className="p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted text-[13px] font-medium">Lapangan</span>
          <LayersIcon className="h-4 w-4 text-blue-600" />
        </div>
        <p className="font-display text-ink mt-1.5 text-[17px] font-bold">
          {venue.courts.length > 0 ? `${venue.courts.length} lapangan` : 'Belum dirinci'}
        </p>
        <p className="text-muted mt-1 text-[13px]">
          {venue.courts.length > 0
            ? [surfaceSummary, envSummary].filter(Boolean).join(' · ')
            : (venue.ringkasanLapangan ?? 'Informasi jumlah lapangan belum tersedia')}
        </p>
      </Card>
    </div>
  );
}
