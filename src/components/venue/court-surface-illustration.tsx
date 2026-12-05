import { cn } from '@/lib/format';
import type { SurfaceTone } from '@/lib/venues';

export interface CourtSurfaceIllustrationProps {
  tone: SurfaceTone;
  variant?: 'card' | 'banner';
  className?: string;
}

const TONE_SURFACE_CLASS: Record<SurfaceTone, string> = {
  hard: 'bg-surface-hard',
  clay: 'bg-surface-clay',
  grass: 'bg-surface-grass',
  indoor: 'bg-surface-indoor',
};

const TONE_ALT: Record<SurfaceTone, string> = {
  hard: 'Hard Court',
  clay: 'Clay Court',
  grass: 'Rumput Sintetis',
  indoor: 'Lapangan Indoor',
};

/**
 * Ilustrasi vektor lapangan tenis dengan warna permukaan sesuai DESIGN.md §2
 * (dipakai saat venue belum memiliki foto).
 */
export function CourtSurfaceIllustration({
  tone,
  variant = 'card',
  className,
}: CourtSurfaceIllustrationProps) {
  const isBanner = variant === 'banner';

  return (
    <div
      role="img"
      aria-label={`Ilustrasi lapangan ${TONE_ALT[tone]}`}
      className={cn(
        'relative flex w-full items-center justify-center overflow-hidden',
        TONE_SURFACE_CLASS[tone],
        isBanner ? 'rounded-card-sm border-border h-[200px] border sm:h-[240px]' : 'h-full',
        className,
      )}
    >
      <svg
        viewBox="0 0 360 180"
        fill="none"
        aria-hidden="true"
        className={cn(
          'text-surface pointer-events-none h-full w-full opacity-35',
          isBanner ? 'max-w-[520px] p-5' : 'p-4',
        )}
      >
        <rect x="20" y="16" width="320" height="148" stroke="currentColor" strokeWidth="3" />
        <line x1="20" y1="36" x2="340" y2="36" stroke="currentColor" strokeWidth="2" />
        <line x1="20" y1="144" x2="340" y2="144" stroke="currentColor" strokeWidth="2" />
        <line x1="95" y1="36" x2="95" y2="144" stroke="currentColor" strokeWidth="2" />
        <line x1="265" y1="36" x2="265" y2="144" stroke="currentColor" strokeWidth="2" />
        <line x1="95" y1="90" x2="265" y2="90" stroke="currentColor" strokeWidth="2" />
        <line x1="180" y1="10" x2="180" y2="170" stroke="currentColor" strokeWidth="3" />
        <line x1="20" y1="90" x2="28" y2="90" stroke="currentColor" strokeWidth="2" />
        <line x1="332" y1="90" x2="340" y2="90" stroke="currentColor" strokeWidth="2" />
      </svg>
    </div>
  );
}
