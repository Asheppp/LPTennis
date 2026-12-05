/**
 * Lapisan data mode prototipe. Komponen hanya boleh mengambil dan mengubah data lewat modul ini,
 * tidak membaca `src/data/` atau localStorage secara langsung. Dengan begitu backend sungguhan
 * bisa dipasang nanti cukup dengan mengganti isi `src/lib/store/`.
 */
export * from './types';
export { DemoError, StorageFullError, errorMessage } from './errors';
export {
  getAllBookings,
  getAllUsers,
  getAllVenues,
  getEffectiveStatus,
  getPublicVenues,
  getSlotOccupancy,
  findBooking,
  findVenue,
  isVenueBookable,
  isDemoFilledSlot,
  DEMO_FILL_PERCENT,
  type SlotOccupant,
} from './db';
import { resetDemoState } from './state';

export { EMPTY_STATE, getDemoState, resetDemoState, updateDemoState } from './state';
export {
  getFilterMetadata,
  getHeroFeaturedVenues,
  getPublicVenueSlugs,
  getSemarangVenueCounts,
  getTonightAvailableVenues,
  getVenueDetailBySlug,
  getVenueSchedule,
  queryVenuesWithAvailability,
  surfacePlaceholderUrl,
  venueHref,
} from './venues';

/** Tombol "Reset data demo": hapus semua kunci `lptennis:` lalu muat ulang halaman. */
export function resetDemoDataAndReload(): void {
  resetDemoState();
  if (typeof window !== 'undefined') window.location.reload();
}
