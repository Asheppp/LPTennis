/**
 * Query venue untuk beranda dan halaman detail (F-01 s/d F-06), dihitung dari store.
 */
import { haversineDistanceKm, SEMARANG_CENTER } from '@/lib/geo';
import { resolveSlotPrice } from '@/lib/pricing';
import {
  addDaysToWibDateString,
  getWibCurrentHour,
  getWibTodayString,
  isWibWeekend,
} from '@/lib/timezone';
import {
  summarizeCourts,
  type HeroSlideItem,
  type SurfaceTone,
  type TonightVenueSlot,
  type VenueDetailData,
  type VenueListItem,
  type VenueSearchFilters,
  type VenueSlotMatrixDay,
} from '@/lib/venues';
import { getPublicVenues, getSlotOccupancy, isVenueBookable, findVenue } from './db';
import { getKatalog, type KatalogVenue } from './katalog';
import type { CourtRecord, DemoState, VenueRecord } from './types';

/** Nama fasilitas dan slug venue yang punya halaman `/venue/{slug}`, per katalog. */
const indeksKatalog = new WeakMap<
  KatalogVenue,
  { facilityNames: Map<string, string>; venueSlugs: Set<string> }
>();

function indeks() {
  const katalog = getKatalog();
  let hasil = indeksKatalog.get(katalog);
  if (!hasil) {
    hasil = {
      facilityNames: new Map(katalog.facilities.map((f) => [f.slug, f.nama])),
      venueSlugs: new Set(katalog.venues.map((v) => v.slug)),
    };
    indeksKatalog.set(katalog, hasil);
  }
  return hasil;
}

/**
 * Tautan halaman venue. Venue di katalog (Supabase atau bawaan prototipe) punya halaman
 * `/venue/{slug}`; venue yang hanya ada di browser (prototipe) memakai `/venue/baru?slug=...`.
 */
export function venueHref(
  slug: string,
  query?: Record<string, string | number | null | undefined>,
  hash?: string,
): string {
  const params = new URLSearchParams();
  let path = `/venue/${slug}`;
  if (!indeks().venueSlugs.has(slug)) {
    path = '/venue/baru';
    params.set('slug', slug);
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== null && value !== undefined && value !== '') params.set(key, String(value));
  }
  const qs = params.toString();
  return `${path}${qs ? `?${qs}` : ''}${hash ? `#${hash}` : ''}`;
}

/** Ilustrasi lapangan yang dipakai saat venue belum punya foto (DESIGN.md). */
export function surfacePlaceholderUrl(tone: SurfaceTone): string {
  return `/placeholders/court-${tone}.svg`;
}

function facilityList(venue: VenueRecord) {
  return venue.facilities
    .map((slug) => ({ slug, nama: indeks().facilityNames.get(slug) ?? slug }))
    .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
}

function activeCourts(venue: VenueRecord): CourtRecord[] {
  return venue.courts.filter((c) => c.aktif);
}

function minRulePrice(courts: CourtRecord[]): number {
  let min = Number.POSITIVE_INFINITY;
  for (const court of courts) {
    for (const rule of court.priceRules) min = Math.min(min, rule.hargaPerJam);
  }
  return min === Number.POSITIVE_INFINITY ? 0 : min;
}

function distanceFromCenter(venue: VenueRecord): number {
  return haversineDistanceKm(SEMARANG_CENTER.lat, SEMARANG_CENTER.lng, venue.lat, venue.lng);
}

export function getFilterMetadata(state: DemoState) {
  const kecamatans = Array.from(new Set(getPublicVenues(state).map((v) => v.kecamatan))).sort(
    (a, b) => a.localeCompare(b, 'id'),
  );
  return { kecamatans, facilities: getKatalog().facilities };
}

export function getSemarangVenueCounts(state: DemoState) {
  const venues = getPublicVenues(state);
  return {
    venueCount: venues.length,
    kecamatanCount: new Set(venues.map((v) => v.kecamatan)).size,
  };
}

/**
 * Venue unggulan untuk hero beranda (PRD §7.1), diurutkan sesuai pilihan admin.
 * Venue tanpa foto memakai ilustrasi permukaan lapangan.
 */
export function getHeroFeaturedVenues(state: DemoState): HeroSlideItem[] {
  return getPublicVenues(state)
    .filter((v) => v.unggulan && isVenueBookable(v))
    .sort(
      (a, b) =>
        (a.urutanUnggulan ?? 99) - (b.urutanUnggulan ?? 99) || a.nama.localeCompare(b.nama, 'id'),
    )
    .map((venue) => {
      const courts = activeCourts(venue);
      const { summary, surfaceTone } = summarizeCourts(courts, venue.ringkasanLapangan);
      const minPrice = minRulePrice(courts);
      const startingFormatted =
        minPrice > 0 ? `Mulai Rp ${new Intl.NumberFormat('id-ID').format(minPrice)}/jam` : '';
      const photo = venue.photos.find((p) => p.kategori === 'lapangan') ?? venue.photos[0];

      return {
        id: venue.id,
        slug: venue.slug,
        nama: venue.nama,
        kecamatan: venue.kecamatan,
        label: `${venue.kecamatan}, Semarang`,
        description: [summary, startingFormatted].filter(Boolean).join(' · ').slice(0, 120),
        imageHeroUrl: photo?.url ?? surfacePlaceholderUrl(surfaceTone),
        imageHeroAlt: photo?.alt ?? `Ilustrasi lapangan tenis ${venue.nama}`,
        imageCredit: photo?.sumber?.nama ?? null,
        urutan: venue.urutanUnggulan ?? 99,
      };
    });
}

/**
 * Daftar venue sesuai filter dan urutan (F-01 s/d F-03).
 * Venue yang bisa dibooking selalu tampil lebih dulu.
 */
export function queryVenuesWithAvailability(
  state: DemoState,
  filters: VenueSearchFilters,
  now: Date,
): VenueListItem[] {
  const isWeekend = isWibWeekend(filters.tanggal);
  const area = filters.area.toLowerCase();
  const results: VenueListItem[] = [];

  for (const venue of getPublicVenues(state)) {
    const isBookable = isVenueBookable(venue);
    if (filters.hanyaBooking && !isBookable) continue;
    if (area && venue.kecamatan.toLowerCase() !== area) continue;
    if (filters.fasilitas.some((slug) => !venue.facilities.includes(slug))) continue;

    const courts = activeCourts(venue);
    const matchingCourts = courts.filter((court) => {
      if (filters.permukaan !== 'all' && court.permukaan !== filters.permukaan) return false;
      if (filters.tipe === 'indoor' && !court.indoor) return false;
      if (filters.tipe === 'outdoor' && court.indoor) return false;
      return true;
    });
    if ((filters.permukaan !== 'all' || filters.tipe !== 'all') && matchingCourts.length === 0) {
      continue;
    }

    const openHours = new Set<number>();
    let availableSlotsCount = 0;
    let minPrice = Number.POSITIVE_INFINITY;
    let matchesRequestedHour = filters.jam === null;

    if (isBookable) {
      const occupancy = getSlotOccupancy(state, venue, filters.tanggal, now);
      for (const court of matchingCourts) {
        const occupied = occupancy.get(court.id);
        for (let hour = venue.jamBuka!; hour < venue.jamTutup!; hour++) {
          if (occupied?.has(hour)) continue;
          const price = resolveSlotPrice(court.priceRules, isWeekend, hour);
          if (!price) continue;
          availableSlotsCount += 1;
          openHours.add(hour);
          minPrice = Math.min(minPrice, price.harga);
          if (hour === filters.jam) matchesRequestedHour = true;
        }
      }
      if (minPrice === Number.POSITIVE_INFINITY) minPrice = minRulePrice(matchingCourts);
    }

    if (filters.jam !== null && (!isBookable || !matchesRequestedHour)) continue;

    const coverPhoto = venue.photos.find((p) => p.kategori === 'lapangan') ?? venue.photos[0];
    const { summary, surfaceTone, hasIndoor } = summarizeCourts(courts, venue.ringkasanLapangan);

    results.push({
      id: venue.id,
      slug: venue.slug,
      nama: venue.nama,
      kecamatan: venue.kecamatan,
      alamat: venue.alamat,
      lat: venue.lat,
      lng: venue.lng,
      distanceKm: distanceFromCenter(venue),
      jamBuka: venue.jamBuka,
      jamTutup: venue.jamTutup,
      parkirMobil: venue.parkirMobil,
      parkirMotor: venue.parkirMotor,
      parkirCatatan: venue.parkirCatatan,
      status: venue.status,
      terverifikasi: venue.terverifikasi,
      bisaBooking: isBookable,
      catatan: venue.catatan,
      photoCount: venue.photos.length,
      coverPhotoUrl: coverPhoto?.url ?? null,
      coverPhotoAlt: coverPhoto?.alt ?? `Ilustrasi lapangan tenis di ${venue.nama}`,
      courtsCount: courts.length,
      courtsSummary: summary,
      surfaceTone,
      hasIndoor,
      facilities: facilityList(venue),
      availableSlotsCount,
      nextOpenHours: Array.from(openHours)
        .sort((a, b) => a - b)
        .slice(0, 4),
      startingPrice: minPrice === Number.POSITIVE_INFINITY ? 0 : minPrice,
    });
  }

  results.sort((a, b) => {
    if (a.bisaBooking !== b.bisaBooking) return a.bisaBooking ? -1 : 1;
    if (filters.urut === 'harga_terendah') {
      const priceA = a.startingPrice > 0 ? a.startingPrice : Number.POSITIVE_INFINITY;
      const priceB = b.startingPrice > 0 ? b.startingPrice : Number.POSITIVE_INFINITY;
      return priceA - priceB || a.distanceKm - b.distanceKm;
    }
    if (filters.urut === 'slot_terbanyak') {
      return b.availableSlotsCount - a.availableSlotsCount || a.distanceKm - b.distanceKm;
    }
    return a.distanceKm - b.distanceKm;
  });

  return results;
}

/**
 * Venue dengan jam kosong malam ini, mulai 18.00 WIB atau jam berikutnya (F-04).
 */
export function getTonightAvailableVenues(
  state: DemoState,
  now: Date,
): { todayStr: string; venues: TonightVenueSlot[] } {
  const todayStr = getWibTodayString(now);
  const startHour = Math.max(18, getWibCurrentHour(now) + 1);
  const isWeekend = isWibWeekend(todayStr);
  const list: TonightVenueSlot[] = [];

  for (const venue of getPublicVenues(state)) {
    if (!isVenueBookable(venue)) continue;
    const occupancy = getSlotOccupancy(state, venue, todayStr, now);
    const hours = new Set<number>();
    let minPrice = Number.POSITIVE_INFINITY;

    for (const court of activeCourts(venue)) {
      const occupied = occupancy.get(court.id);
      for (let hour = startHour; hour < venue.jamTutup!; hour++) {
        if (occupied?.has(hour)) continue;
        const price = resolveSlotPrice(court.priceRules, isWeekend, hour);
        if (!price) continue;
        hours.add(hour);
        minPrice = Math.min(minPrice, price.harga);
      }
    }

    if (hours.size > 0) {
      list.push({
        venueId: venue.id,
        slug: venue.slug,
        nama: venue.nama,
        kecamatan: venue.kecamatan,
        lat: venue.lat,
        lng: venue.lng,
        distanceKm: distanceFromCenter(venue),
        availableTonightHours: Array.from(hours)
          .sort((a, b) => a - b)
          .slice(0, 4),
        startingTonightPrice: minPrice === Number.POSITIVE_INFINITY ? 0 : minPrice,
      });
    }
  }

  list.sort((a, b) => a.distanceKm - b.distanceKm);
  return { todayStr, venues: list };
}

/** Jadwal 7 hari ke depan untuk satu venue (F-06), atau kosong jika venue belum bisa booking. */
export function getVenueSchedule(
  state: DemoState,
  venue: VenueRecord,
  now: Date,
): VenueSlotMatrixDay[] {
  if (!isVenueBookable(venue)) return [];
  const todayStr = getWibTodayString(now);

  return Array.from({ length: 7 }, (_, idx) => {
    const dateStr = addDaysToWibDateString(todayStr, idx);
    const isWeekend = isWibWeekend(dateStr);
    const occupancy = getSlotOccupancy(state, venue, dateStr, now);

    return {
      dateStr,
      isWeekend,
      courts: activeCourts(venue).map((court) => {
        const occupied = occupancy.get(court.id);
        const slots: VenueSlotMatrixDay['courts'][number]['slots'] = [];
        for (let hour = venue.jamBuka!; hour < venue.jamTutup!; hour++) {
          const price = resolveSlotPrice(court.priceRules, isWeekend, hour);
          if (!price) continue;
          slots.push({
            hour,
            price: price.harga,
            isPrimeTime: price.isPrimeTime,
            status: occupied?.has(hour) ? 'booked' : price.isPrimeTime ? 'prime' : 'empty',
          });
        }
        return { courtId: court.id, slots };
      }),
    };
  });
}

/**
 * Detail venue (mitra, info saja, atau instansi). Jadwal hanya dihitung jika `now` diberikan
 * (di browser), supaya halaman statis tidak membawa jadwal tanggal build.
 */
export function getVenueDetailBySlug(
  state: DemoState,
  slug: string,
  now: Date | null,
): VenueDetailData | null {
  const venue = findVenue(state, slug);
  if (!venue || venue.status === 'draf') return null;

  const courts = activeCourts(venue);
  const { summary, surfaceTone } = summarizeCourts(courts, venue.ringkasanLapangan);

  return {
    id: venue.id,
    slug: venue.slug,
    nama: venue.nama,
    kecamatan: venue.kecamatan,
    alamat: venue.alamat,
    kodePos: venue.kodePos,
    lat: venue.lat,
    lng: venue.lng,
    googlePlaceId: venue.googlePlaceId,
    jamBuka: venue.jamBuka,
    jamTutup: venue.jamTutup,
    jamLampu: venue.jamLampu,
    parkirMobil: venue.parkirMobil,
    parkirMotor: venue.parkirMotor,
    parkirCatatan: venue.parkirCatatan,
    aturanList: venue.aturan.map((line) => line.trim()).filter(Boolean),
    catatan: venue.catatan,
    ringkasanLapangan: venue.ringkasanLapangan ?? summary,
    surfaceTone,
    batasRescheduleJam: venue.batasRescheduleJam,
    kebijakanRefund: venue.kebijakanRefund,
    status: venue.status,
    terverifikasi: venue.terverifikasi,
    bisaBooking: isVenueBookable(venue),
    kontakResmi: venue.terverifikasi ? venue.kontakResmi : null,
    photos: venue.photos.map((p) => ({
      id: p.id,
      url: p.url,
      alt: p.alt,
      kategori: p.kategori,
      sumber: p.sumber ?? null,
    })),
    facilities: facilityList(venue),
    courts: courts
      .map((c) => ({
        id: c.id,
        nama: c.nama,
        permukaan: c.permukaan,
        indoor: c.indoor,
        lampu: c.lampu,
      }))
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id', { numeric: true })),
    addons: venue.addons
      .filter((a) => a.aktif)
      .map((a) => ({ id: a.id, nama: a.nama, harga: a.harga, satuan: a.satuan })),
    startingPrice: minRulePrice(courts),
    scheduleDays: now ? getVenueSchedule(state, venue, now) : [],
  };
}

/** Slug semua venue publik, untuk `generateStaticParams` halaman venue. */
export function getPublicVenueSlugs(state: DemoState): string[] {
  return getPublicVenues(state).map((v) => v.slug);
}
