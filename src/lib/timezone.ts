import { WIB_TIMEZONE } from './format';

/**
 * Mengambil tanggal hari ini di zona waktu WIB (Asia/Jakarta) dalam format YYYY-MM-DD.
 */
export function getWibTodayString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: WIB_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Mengambil jam saat ini (0–23) di zona waktu WIB (Asia/Jakarta).
 */
export function getWibCurrentHour(now: Date = new Date()): number {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: WIB_TIMEZONE,
    hour: '2-digit',
    hour12: false,
  }).format(now);
  const parsed = Number.parseInt(hourStr, 10);
  return Number.isNaN(parsed) ? 0 : parsed % 24;
}

/**
 * Mengonversi string tanggal kalender WIB (YYYY-MM-DD) ke objek Date UTC midnight
 * untuk disimpan ke kolom `@db.Date` PostgreSQL tanpa pergeseran hari.
 */
export function wibDateStringToDbDate(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new Error(`Format tanggal tidak valid (harus YYYY-MM-DD): ${dateStr}`);
  }
  return new Date(`${dateStr}T00:00:00.000Z`);
}

/**
 * Mengonversi objek Date dari kolom `@db.Date` kembali menjadi string YYYY-MM-DD.
 */
export function dbDateToWibDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Menambahkan N hari ke tanggal kalender YYYY-MM-DD.
 */
export function addDaysToWibDateString(dateStr: string, days: number): string {
  const base = wibDateStringToDbDate(dateStr);
  base.setUTCDate(base.getUTCDate() + days);
  return dbDateToWibDateString(base);
}

/**
 * Menentukan apakah tanggal YYYY-MM-DD jatuh pada akhir pekan (Sabtu/Minggu) dalam kalender WIB.
 */
export function isWibWeekend(dateStr: string): boolean {
  const day = wibDateStringToDbDate(dateStr).getUTCDay();
  return day === 0 || day === 6;
}

/**
 * Memformat YYYY-MM-DD ke label hari dan tanggal bahasa Indonesia, contoh: `Sab, 5 Des`.
 */
export function formatWibDateLabel(
  dateStr: string,
  todayStr?: string,
): {
  shortDay: string;
  shortDate: string;
  fullLabel: string;
  isToday: boolean;
} {
  const dbDate = wibDateStringToDbDate(dateStr);
  const shortDay = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(dbDate);
  const shortDate = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dbDate);
  const fullLabel = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dbDate);

  const today = todayStr ?? getWibTodayString();
  return {
    shortDay: dateStr === today ? 'Hari ini' : shortDay,
    shortDate,
    fullLabel,
    isToday: dateStr === today,
  };
}
