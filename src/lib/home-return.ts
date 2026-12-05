/**
 * Mengingat posisi beranda (filter + posisi scroll) saat pengguna membuka halaman venue, supaya
 * saat kembali (tombol back browser atau tautan "Kembali ke daftar") posisinya dipulihkan.
 *
 * Ini state navigasi antarmuka per tab, bukan data demo, jadi disimpan di `sessionStorage`
 * (bukan lewat `src/lib/store/`). Semua akses dibungkus try/catch: tanpa sessionStorage,
 * fitur ini diam-diam tidak aktif.
 */

const KEY = 'lptennis:kembali-beranda';

/**
 * Dikirim (sinkron, saat fase layout) setelah posisi scroll beranda dipulihkan, supaya hero bisa
 * langsung memasang header solid sebelum browser menggambar (tanpa kedip transparan).
 */
export const HOME_RESTORED_EVENT = 'lptennis:beranda-dipulihkan';

interface HomeReturnEntry {
  /** Query filter (tanpa `?`), dari `buildVenueSearchQuery`. */
  query: string;
  scrollY: number;
  /** true bila beranda memang sedang "dikembalikan" (back browser / tautan kembali). */
  restore: boolean;
}

function read(): HomeReturnEntry | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as HomeReturnEntry) : null;
  } catch {
    return null;
  }
}

function write(entry: HomeReturnEntry | null) {
  try {
    if (entry) window.sessionStorage.setItem(KEY, JSON.stringify(entry));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // sessionStorage tidak tersedia: abaikan.
  }
}

/** Tandai bahwa kunjungan berikutnya ke beranda adalah "kembali". */
export function markHomeRestore() {
  const entry = read();
  if (entry) write({ ...entry, restore: true });
}

/** Dipanggil saat kartu venue di beranda diklik. */
export function rememberHomePosition(query: string) {
  write({ query, scrollY: Math.round(window.scrollY), restore: false });
  // Tombol back browser memicu popstate: saat itu beranda harus dipulihkan.
  window.addEventListener('popstate', markHomeRestore, { once: true });
}

/** URL beranda terakhir (dengan filter) untuk tautan "Kembali ke daftar venue". */
export function homeReturnHref(): string {
  const entry = read();
  return entry?.query ? `/?${entry.query}` : '/';
}

/** Posisi scroll yang harus dipulihkan untuk filter `query`, tanpa menghapusnya. */
export function peekHomeRestore(query: string): number | null {
  const entry = read();
  return entry && entry.restore && entry.query === query ? entry.scrollY : null;
}

/** Hapus tanda pemulihan setelah dipakai, supaya kunjungan biasa mulai dari atas. */
export function clearHomeRestore() {
  const entry = read();
  if (entry?.restore) write({ ...entry, restore: false });
}
