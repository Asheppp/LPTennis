import type { CourtSurface, DayType, PhotoCategory } from '@prisma/client';

export interface PriceRuleLike {
  hari: DayType;
  jamMulai: number;
  jamSelesai: number;
  hargaPerJam: number;
  isPrimeTime: boolean;
}

export interface ResolvedSlotPrice {
  harga: number;
  isPrimeTime: boolean;
}

/**
 * Menentukan harga per jam dan status prime time dari daftar `price_rules` suatu lapangan.
 */
export function resolveSlotPrice(
  rules: PriceRuleLike[],
  isWeekend: boolean,
  hour: number,
): ResolvedSlotPrice | null {
  const targetDay: DayType = isWeekend ? 'weekend' : 'weekday';
  const match = rules.find(
    (rule) => rule.hari === targetDay && hour >= rule.jamMulai && hour < rule.jamSelesai,
  );
  if (!match) {
    return null;
  }
  return {
    harga: match.hargaPerJam,
    isPrimeTime: match.isPrimeTime,
  };
}

const SURFACE_LABELS: Record<CourtSurface, string> = {
  hard_court: 'Hard Court',
  clay: 'Clay',
  rumput_sintetis: 'Rumput Sintetis',
};

export function formatSurfaceLabel(surface: CourtSurface | null | undefined): string {
  if (!surface) return 'Permukaan belum dirinci';
  return SURFACE_LABELS[surface];
}

const PHOTO_CATEGORY_LABELS: Record<PhotoCategory, string> = {
  lapangan: 'Lapangan',
  parkir: 'Area Parkir',
  ruang_ganti: 'Ruang Ganti',
  lainnya: 'Lainnya',
};

export function formatPhotoCategoryLabel(category: PhotoCategory): string {
  return PHOTO_CATEGORY_LABELS[category];
}
