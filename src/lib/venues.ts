import { BookingStatus, CourtSurface, Prisma } from '@prisma/client';
import { haversineDistanceKm, SEMARANG_CENTER } from './geo';
import { formatSurfaceLabel, resolveSlotPrice } from './pricing';
import { prisma } from './prisma';
import {
  addDaysToWibDateString,
  getWibCurrentHour,
  getWibTodayString,
  isWibWeekend,
  wibDateStringToDbDate,
} from './timezone';

export type VenueSortOption = 'terdekat' | 'harga_terendah' | 'slot_terbanyak';
export type CourtTypeFilter = 'all' | 'indoor' | 'outdoor';

export interface VenueSearchFilters {
  area: string;
  tanggal: string;
  jam: number | null;
  permukaan: CourtSurface | 'all';
  tipe: CourtTypeFilter;
  fasilitas: string[];
  urut: VenueSortOption;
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
  jamBuka: number;
  jamTutup: number;
  parkirMobil: number;
  parkirMotor: number;
  parkirCatatan: string | null;
  photoCount: number;
  coverPhotoUrl: string;
  coverPhotoAlt: string;
  courtsCount: number;
  courtsSummary: string;
  primarySurface: CourtSurface;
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

const VALID_SURFACES: ReadonlySet<string> = new Set(['hard_court', 'clay', 'rumput_sintetis']);
const VALID_SORTS: ReadonlySet<string> = new Set(['terdekat', 'harga_terendah', 'slot_terbanyak']);

/**
 * Mengurai parameter query URL menjadi filter pencarian yang tervalidasi.
 */
export function parseVenueSearchParams(
  rawParams: Record<string, string | string[] | undefined>,
): VenueSearchFilters {
  const todayStr = getWibTodayString();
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

  return {
    area,
    tanggal,
    jam,
    permukaan,
    tipe,
    fasilitas,
    urut,
  };
}

/**
 * Membangun query string untuk menyimpan filter & urutan di URL agar bisa dibagikan.
 */
export function buildVenueSearchQuery(filters: VenueSearchFilters): string {
  const params = new URLSearchParams();
  const todayStr = getWibTodayString();

  if (filters.area) params.set('area', filters.area);
  if (filters.tanggal && filters.tanggal !== todayStr) params.set('tanggal', filters.tanggal);
  if (filters.jam !== null) params.set('jam', String(filters.jam));
  if (filters.permukaan !== 'all') params.set('permukaan', filters.permukaan);
  if (filters.tipe !== 'all') params.set('tipe', filters.tipe);
  if (filters.fasilitas.length > 0) params.set('fasilitas', filters.fasilitas.join(','));
  if (filters.urut !== 'terdekat') params.set('urut', filters.urut);

  return params.toString();
}

function isSlotBlockedByBooking(
  booking: { status: BookingStatus; dikunciSampai: Date | null },
  now: Date,
): boolean {
  if (booking.status === 'batal') return false;
  if (booking.status === 'dikunci' || booking.status === 'menunggu_bayar') {
    return booking.dikunciSampai !== null && booking.dikunciSampai > now;
  }
  return true;
}

function summarizeCourts(courts: Array<{ permukaan: CourtSurface; indoor: boolean }>): {
  summary: string;
  primarySurface: CourtSurface;
  hasIndoor: boolean;
} {
  const count = courts.length;
  const firstSurface = courts[0]?.permukaan ?? 'hard_court';
  const surfaceLabels = Array.from(new Set(courts.map((c) => formatSurfaceLabel(c.permukaan))));
  const hasIndoor = courts.some((c) => c.indoor);
  const hasOutdoor = courts.some((c) => !c.indoor);
  const envLabel = hasIndoor && hasOutdoor ? 'Indoor & Outdoor' : hasIndoor ? 'Indoor' : 'Outdoor';

  return {
    summary: `${count} lapangan · ${surfaceLabels.join(', ')} · ${envLabel}`,
    primarySurface: firstSurface,
    hasIndoor,
  };
}

/**
 * Mengambil daftar kecamatan unik dan fasilitas dari venue mitra terverifikasi.
 */
export async function getFilterMetadata() {
  const [venues, facilities] = await Promise.all([
    prisma.venue.findMany({
      where: { status: 'mitra', terverifikasi: true },
      select: { kecamatan: true },
      orderBy: { kecamatan: 'asc' },
    }),
    prisma.facility.findMany({
      orderBy: { nama: 'asc' },
    }),
  ]);

  const kecamatans = Array.from(new Set(venues.map((v) => v.kecamatan)));
  return { kecamatans, facilities };
}

/**
 * Mengambil daftar venue unggulan untuk Hero Beranda (PRD §7.1).
 */
export async function getHeroFeaturedVenues(): Promise<HeroSlideItem[]> {
  const venues = await prisma.venue.findMany({
    where: {
      status: 'mitra',
      terverifikasi: true,
      unggulan: true,
    },
    orderBy: [{ urutanUnggulan: 'asc' }, { nama: 'asc' }],
    include: {
      photos: {
        where: { kategori: 'lapangan' },
        orderBy: { urutan: 'asc' },
      },
      courts: {
        where: { aktif: true },
        include: { priceRules: true },
      },
    },
  });

  const slides: HeroSlideItem[] = [];
  for (const venue of venues) {
    const heroPhoto = venue.photos[0];
    if (!heroPhoto) continue;

    const minPrice = venue.courts.reduce((min, court) => {
      const courtMin = court.priceRules.reduce(
        (cMin, rule) => Math.min(cMin, rule.hargaPerJam),
        Number.POSITIVE_INFINITY,
      );
      return Math.min(min, courtMin);
    }, Number.POSITIVE_INFINITY);

    const { summary } = summarizeCourts(venue.courts);
    const startingFormatted =
      minPrice < Number.POSITIVE_INFINITY
        ? `Mulai Rp ${new Intl.NumberFormat('id-ID').format(minPrice)}/jam`
        : '';
    const desc = [summary, startingFormatted].filter(Boolean).join(' · ').slice(0, 120);

    slides.push({
      id: venue.id,
      slug: venue.slug,
      nama: venue.nama,
      kecamatan: venue.kecamatan,
      label: `${venue.kecamatan}, Semarang`,
      description: desc,
      imageHeroUrl: heroPhoto.url,
      imageHeroAlt: heroPhoto.alt,
      urutan: venue.urutanUnggulan ?? 99,
    });
  }

  return slides;
}

/**
 * Mengambil daftar venue terverifikasi sesuai filter pencarian dan urutan (F-01 s/d F-04).
 */
export async function queryVenuesWithAvailability(
  filters: VenueSearchFilters,
): Promise<VenueListItem[]> {
  const now = new Date();
  const todayStr = getWibTodayString(now);
  const currentHour = getWibCurrentHour(now);
  const dbDate = wibDateStringToDbDate(filters.tanggal);
  const isWeekend = isWibWeekend(filters.tanggal);

  const where: Prisma.VenueWhereInput = {
    status: 'mitra',
    terverifikasi: true,
  };

  if (filters.area) {
    where.kecamatan = {
      equals: filters.area,
      mode: 'insensitive',
    };
  }

  if (filters.fasilitas.length > 0) {
    where.AND = filters.fasilitas.map((slug) => ({
      facilities: {
        some: {
          facility: { slug },
        },
      },
    }));
  }

  if (filters.permukaan !== 'all' || filters.tipe !== 'all') {
    where.courts = {
      some: {
        aktif: true,
        ...(filters.permukaan !== 'all' ? { permukaan: filters.permukaan } : {}),
        ...(filters.tipe === 'indoor'
          ? { indoor: true }
          : filters.tipe === 'outdoor'
            ? { indoor: false }
            : {}),
      },
    };
  }

  const venues = await prisma.venue.findMany({
    where,
    include: {
      photos: { orderBy: { urutan: 'asc' } },
      facilities: { include: { facility: true } },
      courts: {
        where: { aktif: true },
        include: {
          priceRules: true,
          bookingSlots: {
            where: { tanggal: dbDate },
            include: {
              booking: {
                select: { status: true, dikunciSampai: true },
              },
            },
          },
          slotBlocks: {
            where: { tanggal: dbDate },
          },
        },
      },
    },
  });

  const results: VenueListItem[] = [];

  for (const venue of venues) {
    const matchingCourts = venue.courts.filter((court) => {
      if (filters.permukaan !== 'all' && court.permukaan !== filters.permukaan) return false;
      if (filters.tipe === 'indoor' && !court.indoor) return false;
      if (filters.tipe === 'outdoor' && court.indoor) return false;
      return true;
    });

    if (matchingCourts.length === 0) continue;

    const openHoursSet = new Set<number>();
    let availableSlotsCount = 0;
    let minPrice = Number.POSITIVE_INFINITY;
    let matchesRequestedHour = filters.jam === null;

    for (const court of matchingCourts) {
      const bookedHours = new Set(
        court.bookingSlots
          .filter((slot) => isSlotBlockedByBooking(slot.booking, now))
          .map((slot) => slot.jam),
      );

      for (let hour = venue.jamBuka; hour < venue.jamTutup; hour++) {
        if (filters.tanggal === todayStr && hour <= currentHour) continue;

        const isBlocked = court.slotBlocks.some((b) => hour >= b.jamMulai && hour < b.jamSelesai);
        if (isBlocked || bookedHours.has(hour)) continue;

        const priceInfo = resolveSlotPrice(court.priceRules, isWeekend, hour);
        if (!priceInfo) continue;

        availableSlotsCount += 1;
        openHoursSet.add(hour);
        if (priceInfo.harga < minPrice) minPrice = priceInfo.harga;

        if (filters.jam !== null && hour === filters.jam) {
          matchesRequestedHour = true;
        }
      }
    }

    if (filters.jam !== null && !matchesRequestedHour) {
      continue;
    }

    // Jika semua slot hari terpilih penuh tetapi tanpa filter jam spesifik, hitung harga terendah dari price_rules
    if (minPrice === Number.POSITIVE_INFINITY) {
      for (const court of matchingCourts) {
        for (const rule of court.priceRules) {
          if (rule.hargaPerJam < minPrice) minPrice = rule.hargaPerJam;
        }
      }
    }

    const coverPhoto = venue.photos.find((p) => p.kategori === 'lapangan') ?? venue.photos[0];
    const { summary, primarySurface, hasIndoor } = summarizeCourts(venue.courts);

    results.push({
      id: venue.id,
      slug: venue.slug,
      nama: venue.nama,
      kecamatan: venue.kecamatan,
      alamat: venue.alamat,
      lat: venue.lat,
      lng: venue.lng,
      distanceKm: haversineDistanceKm(
        SEMARANG_CENTER.lat,
        SEMARANG_CENTER.lng,
        venue.lat,
        venue.lng,
      ),
      jamBuka: venue.jamBuka,
      jamTutup: venue.jamTutup,
      parkirMobil: venue.parkirMobil,
      parkirMotor: venue.parkirMotor,
      parkirCatatan: venue.parkirCatatan,
      photoCount: venue.photos.length,
      coverPhotoUrl: coverPhoto?.url ?? '/placeholders/court-hard.svg',
      coverPhotoAlt: coverPhoto?.alt ?? `Lapangan tenis di ${venue.nama}`,
      courtsCount: venue.courts.length,
      courtsSummary: summary,
      primarySurface,
      hasIndoor,
      facilities: venue.facilities.map((vf) => ({
        slug: vf.facility.slug,
        nama: vf.facility.nama,
      })),
      availableSlotsCount,
      nextOpenHours: Array.from(openHoursSet)
        .sort((a, b) => a - b)
        .slice(0, 4),
      startingPrice: minPrice === Number.POSITIVE_INFINITY ? 0 : minPrice,
    });
  }

  results.sort((a, b) => {
    if (filters.urut === 'harga_terendah') {
      return a.startingPrice - b.startingPrice || a.distanceKm - b.distanceKm;
    }
    if (filters.urut === 'slot_terbanyak') {
      return b.availableSlotsCount - a.availableSlotsCount || a.distanceKm - b.distanceKm;
    }
    return a.distanceKm - b.distanceKm;
  });

  return results;
}

/**
 * Mengambil venue dengan slot kosong malam ini (mulai 18.00 WIB atau jam berikutnya).
 */
export async function getTonightAvailableVenues(): Promise<{
  todayStr: string;
  venues: TonightVenueSlot[];
}> {
  const now = new Date();
  const todayStr = getWibTodayString(now);
  const currentHour = getWibCurrentHour(now);
  const startTonightHour = Math.max(18, currentHour + 1);
  const dbDate = wibDateStringToDbDate(todayStr);
  const isWeekend = isWibWeekend(todayStr);

  const venues = await prisma.venue.findMany({
    where: { status: 'mitra', terverifikasi: true },
    include: {
      courts: {
        where: { aktif: true },
        include: {
          priceRules: true,
          bookingSlots: {
            where: { tanggal: dbDate },
            include: { booking: { select: { status: true, dikunciSampai: true } } },
          },
          slotBlocks: { where: { tanggal: dbDate } },
        },
      },
    },
  });

  const tonightList: TonightVenueSlot[] = [];

  for (const venue of venues) {
    const hoursSet = new Set<number>();
    let minTonightPrice = Number.POSITIVE_INFINITY;

    for (const court of venue.courts) {
      const bookedHours = new Set(
        court.bookingSlots
          .filter((slot) => isSlotBlockedByBooking(slot.booking, now))
          .map((slot) => slot.jam),
      );

      for (let hour = startTonightHour; hour < venue.jamTutup; hour++) {
        const isBlocked = court.slotBlocks.some((b) => hour >= b.jamMulai && hour < b.jamSelesai);
        if (isBlocked || bookedHours.has(hour)) continue;

        const priceInfo = resolveSlotPrice(court.priceRules, isWeekend, hour);
        if (!priceInfo) continue;

        hoursSet.add(hour);
        if (priceInfo.harga < minTonightPrice) {
          minTonightPrice = priceInfo.harga;
        }
      }
    }

    if (hoursSet.size > 0) {
      tonightList.push({
        venueId: venue.id,
        slug: venue.slug,
        nama: venue.nama,
        kecamatan: venue.kecamatan,
        lat: venue.lat,
        lng: venue.lng,
        distanceKm: haversineDistanceKm(
          SEMARANG_CENTER.lat,
          SEMARANG_CENTER.lng,
          venue.lat,
          venue.lng,
        ),
        availableTonightHours: Array.from(hoursSet)
          .sort((a, b) => a - b)
          .slice(0, 4),
        startingTonightPrice: minTonightPrice === Number.POSITIVE_INFINITY ? 0 : minTonightPrice,
      });
    }
  }

  tonightList.sort((a, b) => a.distanceKm - b.distanceKm);
  return { todayStr, venues: tonightList };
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
  lat: number;
  lng: number;
  jamBuka: number;
  jamTutup: number;
  jamLampu: string | null;
  parkirMobil: number;
  parkirMotor: number;
  parkirCatatan: string | null;
  aturanList: string[];
  batasRescheduleJam: number;
  kebijakanRefund: string | null;
  terverifikasi: boolean;
  /** Hanya terisi jika `terverifikasi = true` (aturan keamanan #4). */
  kontakResmi: string | null;
  photos: Array<{
    id: string;
    url: string;
    alt: string;
    kategori: 'lapangan' | 'parkir' | 'ruang_ganti' | 'lainnya';
  }>;
  facilities: Array<{ slug: string; nama: string }>;
  courts: Array<{
    id: string;
    nama: string;
    permukaan: CourtSurface;
    indoor: boolean;
    lampu: boolean;
  }>;
  addons: Array<{
    id: string;
    nama: string;
    harga: number;
    satuan: string | null;
  }>;
  scheduleDays: VenueSlotMatrixDay[];
}

/**
 * Mengambil detail lengkap venue beserta jadwal 7 hari ke depan dalam WIB.
 */
export async function getVenueDetailBySlug(slug: string): Promise<VenueDetailData | null> {
  const now = new Date();
  const todayStr = getWibTodayString(now);
  const currentHour = getWibCurrentHour(now);
  const dateStrings = Array.from({ length: 7 }, (_, idx) => addDaysToWibDateString(todayStr, idx));
  const startDbDate = wibDateStringToDbDate(dateStrings[0]!);
  const endDbDate = wibDateStringToDbDate(dateStrings[dateStrings.length - 1]!);

  const venue = await prisma.venue.findUnique({
    where: { slug },
    include: {
      photos: { orderBy: { urutan: 'asc' } },
      facilities: {
        include: { facility: true },
        orderBy: { facility: { nama: 'asc' } },
      },
      courts: {
        where: { aktif: true },
        orderBy: { nama: 'asc' },
        include: {
          priceRules: true,
          bookingSlots: {
            where: {
              tanggal: { gte: startDbDate, lte: endDbDate },
            },
            include: {
              booking: { select: { status: true, dikunciSampai: true } },
            },
          },
          slotBlocks: {
            where: {
              tanggal: { gte: startDbDate, lte: endDbDate },
            },
          },
        },
      },
      addons: {
        where: { aktif: true },
        orderBy: { nama: 'asc' },
      },
    },
  });

  if (!venue || venue.status !== 'mitra' || !venue.terverifikasi) {
    return null;
  }

  const scheduleDays: VenueSlotMatrixDay[] = dateStrings.map((dateStr) => {
    const isWeekend = isWibWeekend(dateStr);
    const courtsData = venue.courts.map((court) => {
      const bookedHours = new Set(
        court.bookingSlots
          .filter(
            (slot) =>
              slot.tanggal.toISOString().slice(0, 10) === dateStr &&
              isSlotBlockedByBooking(slot.booking, now),
          )
          .map((slot) => slot.jam),
      );

      const blocksForDay = court.slotBlocks.filter(
        (b) => b.tanggal.toISOString().slice(0, 10) === dateStr,
      );

      const slots: VenueSlotMatrixDay['courts'][number]['slots'] = [];
      for (let hour = venue.jamBuka; hour < venue.jamTutup; hour++) {
        const priceInfo = resolveSlotPrice(court.priceRules, isWeekend, hour);
        if (!priceInfo) continue;

        const isPastToday = dateStr === todayStr && hour <= currentHour;
        const isBlocked = blocksForDay.some((b) => hour >= b.jamMulai && hour < b.jamSelesai);
        const isOccupied = isPastToday || isBlocked || bookedHours.has(hour);

        slots.push({
          hour,
          price: priceInfo.harga,
          isPrimeTime: priceInfo.isPrimeTime,
          status: isOccupied ? 'booked' : priceInfo.isPrimeTime ? 'prime' : 'empty',
        });
      }

      return {
        courtId: court.id,
        slots,
      };
    });

    return {
      dateStr,
      isWeekend,
      courts: courtsData,
    };
  });

  const aturanList = (venue.aturan ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    id: venue.id,
    slug: venue.slug,
    nama: venue.nama,
    kecamatan: venue.kecamatan,
    alamat: venue.alamat,
    lat: venue.lat,
    lng: venue.lng,
    jamBuka: venue.jamBuka,
    jamTutup: venue.jamTutup,
    jamLampu: venue.jamLampu,
    parkirMobil: venue.parkirMobil,
    parkirMotor: venue.parkirMotor,
    parkirCatatan: venue.parkirCatatan,
    aturanList,
    batasRescheduleJam: venue.batasRescheduleJam,
    kebijakanRefund: venue.kebijakanRefund,
    terverifikasi: venue.terverifikasi,
    kontakResmi: venue.terverifikasi ? venue.kontakResmi : null,
    photos: venue.photos.map((p) => ({
      id: p.id,
      url: p.url,
      alt: p.alt,
      kategori: p.kategori,
    })),
    facilities: venue.facilities.map((vf) => ({
      slug: vf.facility.slug,
      nama: vf.facility.nama,
    })),
    courts: venue.courts.map((c) => ({
      id: c.id,
      nama: c.nama,
      permukaan: c.permukaan,
      indoor: c.indoor,
      lampu: c.lampu,
    })),
    addons: venue.addons.map((a) => ({
      id: a.id,
      nama: a.nama,
      harga: a.harga,
      satuan: a.satuan,
    })),
    scheduleDays,
  };
}
