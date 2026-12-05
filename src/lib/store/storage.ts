/**
 * Pembungkus localStorage dengan kunci berawalan `lptennis:`.
 * Kalau localStorage tidak tersedia (mode privat, diblokir, atau di server), data disimpan
 * di memori saja selama halaman terbuka.
 */
export const STORAGE_PREFIX = 'lptennis:';

const memory = new Map<string, string>();
let cachedStorage: Storage | null | undefined;

function getLocalStorage(): Storage | null {
  if (cachedStorage !== undefined) return cachedStorage;
  if (typeof window === 'undefined') return null;
  try {
    const storage = window.localStorage;
    const probe = `${STORAGE_PREFIX}__probe`;
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    cachedStorage = storage;
  } catch {
    cachedStorage = null;
  }
  return cachedStorage;
}

export function readKey<T>(key: string, fallback: T): T {
  const fullKey = STORAGE_PREFIX + key;
  let raw: string | null | undefined;
  try {
    raw = getLocalStorage()?.getItem(fullKey);
  } catch {
    raw = undefined;
  }
  if (raw === undefined || raw === null) raw = memory.get(fullKey) ?? null;
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export type WriteResult = { ok: true } | { ok: false; reason: 'quota' | 'blocked' };

function isQuotaError(err: unknown): boolean {
  return (
    err instanceof DOMException &&
    (err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014)
  );
}

/**
 * Menyimpan nilai. Kalau localStorage tersedia tetapi menolak menulis (biasanya karena kuota
 * penuh), mengembalikan `{ ok: false }` dan tidak mengubah apa pun, jadi data lama tetap utuh.
 * Kalau localStorage memang tidak tersedia, nilai disimpan di memori dan dianggap berhasil.
 */
export function writeKey(key: string, value: unknown): WriteResult {
  const fullKey = STORAGE_PREFIX + key;
  const raw = JSON.stringify(value);
  const storage = getLocalStorage();
  if (storage) {
    try {
      storage.setItem(fullKey, raw);
    } catch (err) {
      return { ok: false, reason: isQuotaError(err) ? 'quota' : 'blocked' };
    }
  }
  memory.set(fullKey, raw);
  return { ok: true };
}

/** Menghapus semua kunci `lptennis:` dari localStorage dan memori. */
export function clearAllKeys(): void {
  for (const key of Array.from(memory.keys())) {
    if (key.startsWith(STORAGE_PREFIX)) memory.delete(key);
  }
  try {
    const storage = getLocalStorage();
    if (!storage) return;
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch {
    // Abaikan: memori sudah dikosongkan.
  }
}
