/**
 * Menggabungkan katalog venue (Supabase atau data prototipe, lihat `katalog.ts`) dengan
 * perubahan pengguna di `DemoState`. Fungsi di sini murni: menerima state + waktu,
 * mengembalikan data. Mudah diuji.
 */
import { buildSeedBookings } from '@/data/bookings-seed';
import { DEMO_USERS } from '@/data/users';
import { getWibCurrentHour, getWibTodayString } from '@/lib/timezone';
import { hashString } from './hash';
import { getKatalog, isKatalogSupabase, type KatalogVenue, type SlotTerisiRecord } from './katalog';
import type {
  BookingRecord,
  BookingStatus,
  DemoState,
  SlotBlockRecord,
  UserRecord,
  VenueRecord,
} from './types';

/** Persentase slot yang dianggap terisi oleh pemesan di luar sistem (deterministik). */
export const DEMO_FILL_PERCENT = 30;

const venuesCache = new WeakMap<DemoState, { katalog: KatalogVenue; venues: VenueRecord[] }>();

export function getAllVenues(state: DemoState): VenueRecord[] {
  const katalog = getKatalog();
  const cached = venuesCache.get(state);
  if (cached && cached.katalog === katalog) return cached.venues;
  const merged = katalog.venues.map((venue) => {
    const override = state.venueOverrides[venue.id];
    return override ? { ...venue, ...override, id: venue.id, slug: venue.slug } : venue;
  });
  const extras = state.extraVenues.map((venue) => {
    const override = state.venueOverrides[venue.id];
    return override ? { ...venue, ...override, id: venue.id, slug: venue.slug } : venue;
  });
  const result = [...merged, ...extras];
  venuesCache.set(state, { katalog, venues: result });
  return result;
}

/** Venue yang tampil untuk publik (draf hasil pengajuan hanya terlihat di admin). */
export function getPublicVenues(state: DemoState): VenueRecord[] {
  return getAllVenues(state).filter((venue) => venue.status !== 'draf');
}

export function findVenue(state: DemoState, idOrSlug: string): VenueRecord | null {
  return getAllVenues(state).find((v) => v.id === idOrSlug || v.slug === idOrSlug) ?? null;
}

export function isVenueBookable(venue: VenueRecord): boolean {
  return (
    venue.status === 'mitra' &&
    venue.terverifikasi &&
    venue.bisaBooking &&
    venue.jamBuka !== null &&
    venue.jamTutup !== null
  );
}

export function getAllUsers(state: DemoState): UserRecord[] {
  // Akun yang tersimpan sebelum ada username: pakai bagian depan email sebagai username.
  const stored = state.users.map((u) =>
    u.username ? u : { ...u, username: u.email.split('@')[0]!.toLowerCase() },
  );
  return [...DEMO_USERS, ...stored];
}

let seedCache: { key: string; venues: VenueRecord[]; bookings: BookingRecord[] } | null = null;

function getSeedBookings(state: DemoState, todayStr: string): BookingRecord[] {
  // Data Supabase sungguhan: tidak ada booking contoh buatan.
  if (isKatalogSupabase()) return [];
  const venues = getAllVenues(state);
  if (seedCache && seedCache.key === todayStr && seedCache.venues === venues) {
    return seedCache.bookings;
  }
  const bookings = buildSeedBookings(venues, todayStr);
  seedCache = { key: todayStr, venues, bookings };
  return bookings;
}

/** Semua booking: contoh bawaan (beserta perubahannya) + booking buatan pengguna. */
export function getAllBookings(state: DemoState, now: Date): BookingRecord[] {
  const todayStr = getWibTodayString(now);
  const seeds = getSeedBookings(state, todayStr).map((booking) => {
    const update = state.bookingUpdates[booking.kode];
    return update ? { ...booking, ...update } : booking;
  });
  return [...seeds, ...state.bookings];
}

export function findBooking(state: DemoState, kode: string, now: Date): BookingRecord | null {
  const normalized = kode.trim().toUpperCase();
  return getAllBookings(state, now).find((b) => b.kode === normalized) ?? null;
}

/** Status efektif: booking yang belum dibayar sampai kunci 15 menit habis dianggap batal. */
export function getEffectiveStatus(booking: BookingRecord, now: Date): BookingStatus {
  if (
    (booking.status === 'dikunci' || booking.status === 'menunggu_bayar') &&
    booking.dikunciSampai !== null &&
    new Date(booking.dikunciSampai).getTime() <= now.getTime()
  ) {
    return 'batal';
  }
  return booking.status;
}

/** Apakah booking ini sedang menahan slotnya (lunas, selesai, atau masih dalam kunci 15 menit). */
export function isBookingHoldingSlot(booking: BookingRecord, now: Date): boolean {
  const status = getEffectiveStatus(booking, now);
  return status !== 'batal';
}

export function isDemoFilledSlot(
  venueSlug: string,
  courtId: string,
  tanggal: string,
  jam: number,
): boolean {
  return hashString(`${venueSlug}|${courtId}|${tanggal}|${jam}`) % 100 < DEMO_FILL_PERCENT;
}

export type SlotOccupant =
  | { kind: 'booking'; booking: BookingRecord }
  | { kind: 'block'; block: SlotBlockRecord }
  | { kind: 'demo' }
  | { kind: 'database'; status: SlotTerisiRecord['status'] }
  | { kind: 'past' };

/**
 * Peta penghuni slot untuk satu venue di satu tanggal: courtId → jam → penghuni.
 * Urutan prioritas: booking (termasuk walk-in) → blokir mitra → jam terisi menurut database
 * (Supabase) → jam yang sudah lewat → slot terisi contoh (hash deterministik, hanya prototipe).
 */
export function getSlotOccupancy(
  state: DemoState,
  venue: VenueRecord,
  tanggal: string,
  now: Date,
): Map<string, Map<number, SlotOccupant>> {
  const todayStr = getWibTodayString(now);
  const currentHour = getWibCurrentHour(now);
  const result = new Map<string, Map<number, SlotOccupant>>();
  for (const court of venue.courts) result.set(court.id, new Map());

  const bookings = getAllBookings(state, now).filter(
    (b) => b.venueId === venue.id && b.tanggal === tanggal && isBookingHoldingSlot(b, now),
  );
  for (const booking of bookings) {
    const courtMap = result.get(booking.courtId);
    if (!courtMap) continue;
    for (const slot of booking.slots) courtMap.set(slot.jam, { kind: 'booking', booking });
  }

  const blocks = state.blocks.filter((b) => b.venueId === venue.id && b.tanggal === tanggal);
  for (const block of blocks) {
    const courtMap = result.get(block.courtId);
    if (!courtMap) continue;
    for (let jam = block.jamMulai; jam < block.jamSelesai; jam++) {
      if (!courtMap.has(jam)) courtMap.set(jam, { kind: 'block', block });
    }
  }

  const katalog = getKatalog();
  for (const slot of katalog.slotTerisi) {
    if (slot.tanggal !== tanggal) continue;
    const courtMap = result.get(slot.courtId);
    if (courtMap && !courtMap.has(slot.jam)) {
      courtMap.set(slot.jam, { kind: 'database', status: slot.status });
    }
  }
  const isiContoh = katalog.sumber === 'prototipe';

  if (venue.jamBuka !== null && venue.jamTutup !== null) {
    for (const court of venue.courts) {
      const courtMap = result.get(court.id)!;
      for (let jam = venue.jamBuka; jam < venue.jamTutup; jam++) {
        if (courtMap.has(jam)) continue;
        if (tanggal < todayStr || (tanggal === todayStr && jam <= currentHour)) {
          courtMap.set(jam, { kind: 'past' });
        } else if (isiContoh && isDemoFilledSlot(venue.slug, court.id, tanggal, jam)) {
          courtMap.set(jam, { kind: 'demo' });
        }
      }
    }
  }

  return result;
}
