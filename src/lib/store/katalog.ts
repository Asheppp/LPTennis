/**
 * Katalog venue: data venue, lapangan, harga, fasilitas, foto, dan jam yang sudah terisi.
 *
 * - Dengan Supabase (Tahap 2): katalog dimuat di server oleh `muatKatalogVenue()`
 *   (`katalog-server.ts`) lalu diteruskan ke browser lewat `<KatalogProvider>`.
 * - Tanpa `.env.local` (mode prototipe): katalog bawaan dari `src/data/`.
 *
 * Fungsi store (`getAllVenues`, `getSlotOccupancy`, dst.) membaca katalog aktif lewat
 * `getKatalog()`, jadi komponen tidak perlu tahu dari mana datanya berasal.
 */
import { FACILITIES } from '@/data/facilities';
import { BASE_VENUES } from '@/data/venues';
import type { FacilityRecord, VenueRecord } from './types';

/** Jam yang tidak tersedia menurut database (view `slot_availability`). */
export interface SlotTerisiRecord {
  courtId: string;
  tanggal: string;
  jam: number;
  status: 'terisi' | 'dikunci' | 'diblokir';
}

export interface KatalogVenue {
  sumber: 'supabase' | 'prototipe';
  venues: VenueRecord[];
  facilities: FacilityRecord[];
  slotTerisi: SlotTerisiRecord[];
  /** ISO timestamp saat katalog dimuat (untuk diagnosis cache). */
  dimuatPada: string;
}

export const KATALOG_PROTOTIPE: KatalogVenue = Object.freeze({
  sumber: 'prototipe',
  venues: BASE_VENUES,
  facilities: FACILITIES,
  slotTerisi: [],
  dimuatPada: '1970-01-01T00:00:00.000Z',
}) as KatalogVenue;

let aktif: KatalogVenue = KATALOG_PROTOTIPE;

export function getKatalog(): KatalogVenue {
  return aktif;
}

/**
 * Mengganti katalog aktif. Mengembalikan true bila katalog benar-benar berubah. Dipanggil oleh
 * `muatKatalogVenue()` di server dan `<KatalogProvider>` di browser.
 */
export function setKatalog(katalog: KatalogVenue): boolean {
  if (katalog === aktif) return false;
  aktif = katalog;
  return true;
}

export function isKatalogSupabase(): boolean {
  return aktif.sumber === 'supabase';
}
