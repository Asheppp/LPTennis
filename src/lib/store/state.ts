/**
 * State perubahan pengguna (booking baru, blokir slot, edit venue, sesi, dst.).
 * Satu sumber data untuk seluruh aplikasi: komponen berlangganan lewat `useDemoState()`,
 * jadi perubahan dari Dashboard Mitra langsung terlihat di halaman pemain.
 */
import { StorageFullError } from './errors';
import { clearAllKeys, readKey, STORAGE_PREFIX, writeKey } from './storage';
import type { DemoState } from './types';

const STATE_KEYS: Record<keyof DemoState, string> = {
  venueOverrides: 'venue-overrides',
  extraVenues: 'venues-baru',
  bookings: 'bookings',
  bookingUpdates: 'booking-updates',
  blocks: 'slot-blocks',
  users: 'users',
  session: 'session',
  applications: 'pengajuan-venue',
  payoutUpdates: 'payout-updates',
};

/** State awal (tanpa perubahan). Dipakai juga saat render di server / build. */
export const EMPTY_STATE: DemoState = Object.freeze({
  venueOverrides: {},
  extraVenues: [],
  bookings: [],
  bookingUpdates: {},
  blocks: [],
  users: [],
  session: null,
  applications: [],
  payoutUpdates: {},
}) as DemoState;

let current: DemoState | null = null;
const listeners = new Set<() => void>();

function loadFromStorage(): DemoState {
  const state = {} as Record<keyof DemoState, unknown>;
  for (const key of Object.keys(STATE_KEYS) as Array<keyof DemoState>) {
    state[key] = readKey(STATE_KEYS[key], EMPTY_STATE[key]);
  }
  return state as DemoState;
}

function emit() {
  for (const listener of listeners) listener();
}

function handleStorageEvent(event: StorageEvent) {
  if (event.key === null || event.key.startsWith(STORAGE_PREFIX)) {
    current = loadFromStorage();
    emit();
  }
}

export function getDemoState(): DemoState {
  if (typeof window === 'undefined') return EMPTY_STATE;
  if (!current) current = loadFromStorage();
  return current;
}

export function getServerDemoState(): DemoState {
  return EMPTY_STATE;
}

export function updateDemoState<K extends keyof DemoState>(
  key: K,
  updater: (previous: DemoState[K]) => DemoState[K],
): void {
  const previous = getDemoState();
  const nextValue = updater(previous[key]);
  const result = writeKey(STATE_KEYS[key], nextValue);
  // Gagal simpan: state tidak diubah supaya layar tetap sama dengan data yang tersimpan.
  if (!result.ok) {
    throw new StorageFullError(
      result.reason === 'quota'
        ? undefined
        : 'Browser menolak menyimpan data demo, jadi perubahan ini tidak tersimpan. Matikan mode yang memblokir penyimpanan situs, lalu coba lagi.',
    );
  }
  current = { ...previous, [key]: nextValue };
  emit();
}

/**
 * Memberi tahu komponen bahwa data turunan berubah walau isi state sama (mis. katalog venue
 * dari server diperbarui), dengan membuat objek state baru.
 */
export function segarkanDemoState(): void {
  if (typeof window === 'undefined') return;
  current = { ...getDemoState() };
  emit();
}

export function subscribeDemoState(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorageEvent);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorageEvent);
    }
  };
}

/** Menghapus semua kunci `lptennis:` dan mengembalikan data demo ke kondisi awal. */
export function resetDemoState(): void {
  clearAllKeys();
  current = loadFromStorage();
  emit();
}
