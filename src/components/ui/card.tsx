import type { HTMLAttributes, ReactNode } from 'react';
import { cn, formatRupiah } from '@/lib/format';
import { buttonVariants } from './button';
import { TagChip } from './chip';
import { CarIcon, ClockIcon, MapPinIcon } from './icons';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  size?: 'lg' | 'sm';
  tone?: 'light' | 'dark';
}

/**
 * Kartu dasar sesuai DESIGN.md bagian 4 (radius besar 18 px, kecil 14 px).
 */
export function Card({ size = 'lg', tone = 'light', className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'border',
        tone === 'dark'
          ? 'border-navy-600 bg-navy-900 text-surface'
          : 'border-border bg-surface text-ink',
        size === 'lg' ? 'rounded-card-lg' : 'rounded-card-sm',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export interface InfoCardProps {
  label: string;
  value: string;
  caption?: string;
  icon?: ReactNode;
  className?: string;
}

/**
 * Kartu info venue sesuai DESIGN.md bagian 5:
 * label kecil muted di atas, nilai 17 px tebal, keterangan 13 px.
 */
export function InfoCard({ label, value, caption, icon, className }: InfoCardProps) {
  return (
    <Card size="sm" className={cn('p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted text-[13px] font-medium">{label}</span>
        {icon ? <span className="text-blue-600">{icon}</span> : null}
      </div>
      <p className="font-display text-ink mt-1.5 text-[17px] leading-snug font-bold">{value}</p>
      {caption ? <p className="text-muted mt-1 text-[13px]">{caption}</p> : null}
    </Card>
  );
}

export type CourtSurfaceTone = 'hard' | 'clay' | 'grass' | 'indoor';

const SURFACE_BG_CLASS: Record<CourtSurfaceTone, string> = {
  hard: 'bg-surface-hard',
  clay: 'bg-surface-clay',
  grass: 'bg-surface-grass',
  indoor: 'bg-surface-indoor',
};

export interface VenueCardPreviewProps {
  name: string;
  kecamatan: string;
  photoCount: number;
  distanceLabel: string;
  courtsSummary: string;
  parkingLabel: string;
  hoursLabel: string;
  facilities: string[];
  availableToday: number;
  startingPrice: number;
  surfaceTone?: CourtSurfaceTone;
  href?: string;
  className?: string;
}

/**
 * Kartu venue sesuai DESIGN.md bagian 5.
 * Menampilkan ilustrasi lapangan / placeholder foto 140 px + informasi ringkas venue.
 */
export function VenueCardPreview({
  name,
  kecamatan,
  photoCount,
  distanceLabel,
  courtsSummary,
  parkingLabel,
  hoursLabel,
  facilities,
  availableToday,
  startingPrice,
  surfaceTone = 'hard',
  href = '#jadwal',
  className,
}: VenueCardPreviewProps) {
  return (
    <Card size="lg" className={cn('flex flex-col overflow-hidden', className)}>
      <div
        className={cn(
          'text-surface relative flex h-[140px] w-full flex-col justify-between p-3.5',
          SURFACE_BG_CLASS[surfaceTone],
        )}
      >
        {/* Garis lapangan tenis minimalis dekoratif */}
        <svg
          viewBox="0 0 320 140"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
        >
          <rect
            x="24"
            y="18"
            width="272"
            height="104"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <line x1="160" y1="18" x2="160" y2="122" stroke="currentColor" strokeWidth="2" />
          <line x1="24" y1="36" x2="296" y2="36" stroke="currentColor" strokeWidth="1.5" />
          <line x1="24" y1="104" x2="296" y2="104" stroke="currentColor" strokeWidth="1.5" />
          <line x1="88" y1="36" x2="88" y2="104" stroke="currentColor" strokeWidth="1.5" />
          <line x1="232" y1="36" x2="232" y2="104" stroke="currentColor" strokeWidth="1.5" />
          <line x1="88" y1="70" x2="232" y2="70" stroke="currentColor" strokeWidth="1.5" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="rounded-pill bg-navy-900/80 text-surface inline-flex items-center px-3 py-1 text-[12px] font-semibold backdrop-blur-xs">
            {kecamatan}
          </span>
          <span className="rounded-pill bg-navy-900/75 text-muted-dark inline-flex items-center px-2.5 py-1 text-[12px] font-medium">
            {photoCount} foto
          </span>
        </div>

        <span className="rounded-control bg-navy-900/65 text-muted-dark relative z-10 self-end px-2 py-0.5 text-[11px] font-medium">
          [Foto]
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-ink text-[18px] leading-snug font-bold">{name}</h3>
            <span className="text-muted inline-flex shrink-0 items-center gap-1 text-[13px] font-medium">
              <MapPinIcon className="h-3.5 w-3.5 text-blue-600" />
              {distanceLabel}
            </span>
          </div>
          <p className="text-muted mt-1 text-[14px]">{courtsSummary}</p>
        </div>

        <div className="text-muted flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px]">
          <span className="inline-flex items-center gap-1.5">
            <CarIcon className="h-4 w-4 text-blue-600" />
            {parkingLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ClockIcon className="h-4 w-4 text-blue-600" />
            {hoursLabel}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {facilities.slice(0, 3).map((facility) => (
            <TagChip key={facility}>{facility}</TagChip>
          ))}
        </div>

        <div className="border-border mt-auto flex items-center justify-between gap-3 border-t pt-3">
          <div>
            <p className="text-muted text-[12px] font-medium">
              {availableToday > 0 ? `${availableToday} slot kosong hari ini` : 'Penuh hari ini'}
            </p>
            <p className="font-display text-ink text-[18px] font-extrabold">
              {formatRupiah(startingPrice)}
              <span className="text-muted font-sans text-[13px] font-normal"> / jam</span>
            </p>
          </div>
          <a href={href} className={buttonVariants({ variant: 'primary' })}>
            Lihat jadwal
          </a>
        </div>
      </div>
    </Card>
  );
}
