import type { CourtSurface, DayType, PhotoCategory } from './store/types';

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
 * Menentukan harga per jam dan status prime time dari daftar aturan harga suatu lapangan.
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

/**
 * Pola tarif standar LP Tennis: hari kerja off-peak sampai 16.00 lalu prime time; akhir pekan
 * prime time sampai 10.00, off-peak 10.00–16.00, lalu prime time lagi.
 */
export function buildStandardPriceRules(
  offPeak: number,
  prime: number,
  jamBuka: number,
  jamTutup: number,
): PriceRuleLike[] {
  const primeStart = Math.min(Math.max(16, jamBuka), jamTutup);
  const morningPrimeEnd = Math.min(Math.max(10, jamBuka), jamTutup);
  const rule = (hari: DayType, jamMulai: number, jamSelesai: number, isPrimeTime: boolean) => ({
    hari,
    jamMulai,
    jamSelesai,
    hargaPerJam: isPrimeTime ? prime : offPeak,
    isPrimeTime,
  });
  return [
    rule('weekday', jamBuka, primeStart, false),
    rule('weekday', primeStart, jamTutup, true),
    rule('weekend', jamBuka, morningPrimeEnd, true),
    rule('weekend', morningPrimeEnd, primeStart, false),
    rule('weekend', primeStart, jamTutup, true),
  ].filter((r) => r.jamSelesai > r.jamMulai);
}

/** Harga off-peak dan prime time sebuah lapangan (untuk form edit tarif). */
export function summarizeCourtPrices(rules: PriceRuleLike[]): { offPeak: number; prime: number } {
  const offPeak = rules.find((r) => !r.isPrimeTime)?.hargaPerJam;
  const prime = rules.find((r) => r.isPrimeTime)?.hargaPerJam;
  return { offPeak: offPeak ?? prime ?? 0, prime: prime ?? offPeak ?? 0 };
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
