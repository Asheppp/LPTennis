/**
 * Error yang pesannya aman dan jelas untuk ditampilkan ke pengguna. Semua error domain
 * (booking, mitra, admin, auth) dan error penyimpanan turunan dari kelas ini.
 */
export class DemoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DemoError';
  }
}

/** Data tidak bisa disimpan karena penyimpanan browser (localStorage) penuh atau ditolak. */
export class StorageFullError extends DemoError {
  constructor(
    message = 'Penyimpanan browser penuh, jadi perubahan ini tidak tersimpan. Hapus beberapa foto venue atau tekan "Reset data demo", lalu coba lagi.',
  ) {
    super(message);
    this.name = 'StorageFullError';
  }
}

/** Pesan error untuk ditampilkan: pesan asli untuk DemoError, selain itu `fallback`. */
export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof DemoError ? err.message : fallback;
}
