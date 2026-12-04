/**
 * Utilitas pemformatan mata uang, jam, dan zona waktu WIB (Asia/Jakarta).
 */

export const WIB_TIMEZONE = 'Asia/Jakarta';

/**
 * Format nominal ke format rupiah Indonesia, contoh: `Rp 150.000`.
 */
export function formatRupiah(amount: number): string {
  const safeAmount = Math.round(amount);
  const formatted = new Intl.NumberFormat('id-ID').format(safeAmount);
  return `Rp ${formatted}`;
}

/**
 * Format jam integer (0–23) ke format titik dua digit, contoh: `19.00`.
 */
export function formatJam(hour: number): string {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  return `${String(normalized).padStart(2, '0')}.00`;
}

/**
 * Format rentang jam, contoh: `06.00 – 22.00`.
 */
export function formatRentangJam(startHour: number, endHour: number): string {
  return `${formatJam(startHour)} – ${formatJam(endHour)}`;
}

/**
 * Menggabungkan class Tailwind secara sederhana tanpa dependensi tambahan.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
