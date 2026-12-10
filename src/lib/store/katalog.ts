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
  /** terisi = lunas/selesai; ditahan = menunggu konfirmasi/bayar; diblokir = blokir mitra. */
  status: 'terisi' | 'ditahan' | 'diblokir';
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

let terakhirDariServer: KatalogVenue | null = null;

/**
 * Dipanggil `KatalogProvider` saat render. Hanya memasang katalog bila server mengirim katalog
 * baru, supaya pembaruan jadwal dari Realtime di browser tidak tertimpa render ulang biasa.
 * Mengembalikan true bila katalog aktif berubah.
 */
export function pasangKatalogServer(katalog: KatalogVenue): boolean {
  if (katalog === terakhirDariServer) return false;
  terakhirDariServer = katalog;
  return setKatalog(katalog);
}

/** Ganti jam terisi untuk lapangan tertentu (hasil ambil ulang dari database). */
export function gantiSlotTerisi(courtIds: string[], slotBaru: SlotTerisiRecord[]): void {
  const lapangan = new Set(courtIds);
  aktif = {
    ...aktif,
    slotTerisi: [...aktif.slotTerisi.filter((s) => !lapangan.has(s.courtId)), ...slotBaru],
    dimuatPada: new Date().toISOString(),
  };
}

export function isKatalogSupabase(): boolean {
  return aktif.sumber === 'supabase';
}
