/**
 * Tipe tampilan venue dan helper filter pencarian. Tidak membaca data sendiri:
 * pengambilan data ada di `src/lib/store/`.
 */
import { formatSurfaceLabel } from './pricing';
import type { CourtSurface, PhotoCategory, VenueStatus } from './store/types';
import { addDaysToWibDateString } from './timezone';

export type VenueSortOption = 'terdekat' | 'harga_terendah' | 'slot_terbanyak';
export type CourtTypeFilter = 'all' | 'indoor' | 'outdoor';
export type SurfaceTone = 'hard' | 'clay' | 'grass' | 'indoor';

export interface VenueSearchFilters {
  area: string;
  tanggal: string;
  jam: number | null;
  permukaan: CourtSurface | 'all';
  tipe: CourtTypeFilter;
  fasilitas: string[];
  urut: VenueSortOption;
  hanyaBooking: boolean;
}

export interface VenueListItem {
  id: string;
  slug: string;
  nama: string;
  kecamatan: string;
  alamat: string;
  lat: number;
  lng: number;
  distanceKm: number;
  jamBuka: number | null;
  jamTutup: number | null;
  parkirMobil: number;
  parkirMotor: number;
  parkirCatatan: string | null;
  status: VenueStatus;
  terverifikasi: boolean;
  bisaBooking: boolean;
  catatan: string | null;
  photoCount: number;
  coverPhotoUrl: string | null;
  coverPhotoAlt: string;
  courtsCount: number;
  courtsSummary: string;
  surfaceTone: SurfaceTone;
  hasIndoor: boolean;
  facilities: Array<{ slug: string; nama: string }>;
  availableSlotsCount: number;
  nextOpenHours: number[];
  startingPrice: number;
}

export interface HeroSlideItem {
  id: string;
  slug: string;
  nama: string;
  kecamatan: string;
  label: string;
  description: string;
  imageHeroUrl: string;
  imageHeroAlt: string;
  /** Nama situs asal foto hero (mis. "Trip.com"), null untuk foto sendiri/ilustrasi. */
  imageCredit: string | null;
  urutan: number;
}

export interface TonightVenueSlot {
  venueId: string;
  slug: string;
  nama: string;
  kecamatan: string;
  lat: number;
  lng: number;
  distanceKm: number;
  availableTonightHours: number[];
  startingTonightPrice: number;
}

export interface VenueSlotMatrixDay {
  dateStr: string;
  isWeekend: boolean;
  courts: Array<{
    courtId: string;
    slots: Array<{
      hour: number;
      price: number;
      isPrimeTime: boolean;
      status: 'empty' | 'prime' | 'booked';
    }>;
  }>;
}

export interface VenueDetailData {
  id: string;
  slug: string;
  nama: string;
  kecamatan: string;
  alamat: string;
  kodePos: string | null;
  lat: number;
  lng: number;
  googlePlaceId: string | null;
  jamBuka: number | null;
  jamTutup: number | null;
  jamLampu: string | null;
  parkirMobil: number;
  parkirMotor: number;
  parkirCatatan: string | null;
  aturanList: string[];
  catatan: string | null;
  ringkasanLapangan: string | null;
  surfaceTone: SurfaceTone;
  batasRescheduleJam: number;
  kebijakanRefund: string | null;
  status: VenueStatus;
  terverifikasi: boolean;
  bisaBooking: boolean;
  /** Hanya terisi jika `terverifikasi = true`, dan selalu nomor contoh. */
  kontakResmi: string | null;
  photos: Array<{
    id: string;
    url: string;
    alt: string;
    kategori: PhotoCategory;
    sumber: { nama: string; url: string } | null;
  }>;
  facilities: Array<{ slug: string; nama: string }>;
  courts: Array<{
    id: string;
    nama: string;
    permukaan: CourtSurface | null;
    indoor: boolean;
    lampu: boolean;
  }>;
  addons: Array<{
    id: string;
    nama: string;
    harga: number;
    satuan: string | null;
  }>;
  startingPrice: number;
  scheduleDays: VenueSlotMatrixDay[];
}

const VALID_SURFACES: ReadonlySet<string> = new Set(['hard_court', 'clay', 'rumput_sintetis']);
const VALID_SORTS: ReadonlySet<string> = new Set(['terdekat', 'harga_terendah', 'slot_terbanyak']);

export type RawSearchParams = Record<string, string | string[] | undefined>;

/** Mengubah `URLSearchParams` menjadi objek biasa (kunci berulang menjadi array). */
export function searchParamsToRecord(params: URLSearchParams): RawSearchParams {
  const record: RawSearchParams = {};
  for (const [key, value] of params.entries()) {
    const existing = record[key];
    if (existing === undefined) record[key] = value;
    else record[key] = Array.isArray(existing) ? [...existing, value] : [existing, value];
  }
  return record;
}

/**
 * Mengurai parameter query URL menjadi filter pencarian yang tervalidasi.
 */
export function parseVenueSearchParams(
  rawParams: RawSearchParams,
  todayStr: string,
): VenueSearchFilters {
  const maxDateStr = addDaysToWibDateString(todayStr, 6);

  const pickOne = (key: string): string => {
    const val = rawParams[key];
    if (Array.isArray(val)) return val[0]?.trim() ?? '';
    return val?.trim() ?? '';
  };

  const area = pickOne('area');
  const rawDate = pickOne('tanggal');
  const isDateValid =
    /^\d{4}-\d{2}-\d{2}$/.test(rawDate) && rawDate >= todayStr && rawDate <= maxDateStr;
  const tanggal = isDateValid ? rawDate : todayStr;

  const rawJam = pickOne('jam');
  const parsedJam = rawJam ? Number.parseInt(rawJam, 10) : Number.NaN;
  const jam = !Number.isNaN(parsedJam) && parsedJam >= 6 && parsedJam <= 21 ? parsedJam : null;

  const rawSurface = pickOne('permukaan');
  const permukaan: CourtSurface | 'all' = VALID_SURFACES.has(rawSurface)
    ? (rawSurface as CourtSurface)
    : 'all';

  const rawTipe = pickOne('tipe');
  const tipe: CourtTypeFilter = rawTipe === 'indoor' || rawTipe === 'outdoor' ? rawTipe : 'all';

  const rawFasilitas = rawParams.fasilitas;
  const fasilitasList = Array.isArray(rawFasilitas)
    ? rawFasilitas.flatMap((v) => v.split(','))
    : typeof rawFasilitas === 'string'
      ? rawFasilitas.split(',')
      : [];
  const fasilitas = Array.from(
    new Set(fasilitasList.map((f) => f.trim()).filter((f) => f.length > 0)),
  );

  const rawUrut = pickOne('urut');
  const urut: VenueSortOption = VALID_SORTS.has(rawUrut)
    ? (rawUrut as VenueSortOption)
    : 'terdekat';

  const rawBooking = pickOne('booking');
  const hanyaBooking = rawBooking !== 'semua';

  return { area, tanggal, jam, permukaan, tipe, fasilitas, urut, hanyaBooking };
}

/**
 * Membangun query string untuk menyimpan filter & urutan di URL agar bisa dibagikan.
 */
export function buildVenueSearchQuery(filters: VenueSearchFilters, todayStr: string): string {
  const params = new URLSearchParams();

  if (filters.area) params.set('area', filters.area);
  if (filters.tanggal && filters.tanggal !== todayStr) params.set('tanggal', filters.tanggal);
  if (filters.jam !== null) params.set('jam', String(filters.jam));
  if (filters.permukaan !== 'all') params.set('permukaan', filters.permukaan);
  if (filters.tipe !== 'all') params.set('tipe', filters.tipe);
  if (filters.fasilitas.length > 0) params.set('fasilitas', filters.fasilitas.join(','));
  if (filters.urut !== 'terdekat') params.set('urut', filters.urut);
  if (!filters.hanyaBooking) params.set('booking', 'semua');

  return params.toString();
}

export function resolveSurfaceTone(
  courts: Array<{ permukaan: CourtSurface | null; indoor: boolean }>,
  ringkasanLapangan?: string | null,
): SurfaceTone {
  if (courts.some((c) => c.permukaan === 'clay')) return 'clay';
  if (courts.some((c) => c.permukaan === 'rumput_sintetis')) return 'grass';
  if (courts.length > 0 && courts.every((c) => c.indoor)) return 'indoor';
  if (courts.length === 0 && ringkasanLapangan) {
    const lower = ringkasanLapangan.toLowerCase();
    if (lower.includes('clay')) return 'clay';
    if (lower.includes('indoor') && !lower.includes('outdoor')) return 'indoor';
  }
  return 'hard';
}

export function summarizeCourts(
  courts: Array<{ permukaan: CourtSurface | null; indoor: boolean }>,
  ringkasanLapangan?: string | null,
): { summary: string; surfaceTone: SurfaceTone; hasIndoor: boolean } {
  const surfaceTone = resolveSurfaceTone(courts, ringkasanLapangan);
  const hasIndoor = courts.some((c) => c.indoor);

  if (courts.length === 0) {
    return {
      summary: ringkasanLapangan ?? 'Jumlah & jenis lapangan belum diketahui',
      surfaceTone,
      hasIndoor: ringkasanLapangan?.toLowerCase().includes('indoor') ?? false,
    };
  }

  const surfaceLabels = Array.from(
    new Set(
      courts
        .map((c) => (c.permukaan ? formatSurfaceLabel(c.permukaan) : null))
        .filter((s): s is string => Boolean(s)),
    ),
  );
  const hasOutdoor = courts.some((c) => !c.indoor);
  const envLabel = hasIndoor && hasOutdoor ? 'Indoor & Outdoor' : hasIndoor ? 'Indoor' : 'Outdoor';

  const summaryParts = [`${courts.length} lapangan`];
  if (surfaceLabels.length > 0) summaryParts.push(surfaceLabels.join(', '));
  summaryParts.push(envLabel);

  return { summary: summaryParts.join(' · '), surfaceTone, hasIndoor };
}
