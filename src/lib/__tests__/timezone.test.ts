// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  addDaysToWibDateString,
  dbDateToWibDateString,
  getWibCurrentHour,
  getWibTodayString,
  isWibWeekend,
  wibDateStringToDbDate,
} from '@/lib/timezone';

describe('WIB timezone helpers', () => {
  it('mengonversi timestamp UTC ke tanggal & jam WIB dengan benar', () => {
    // 2026-12-05 18:30 UTC = 2026-12-06 01:30 WIB (UTC+7)
    const utcDate = new Date('2026-12-05T18:30:00.000Z');
    expect(getWibTodayString(utcDate)).toBe('2026-12-06');
    expect(getWibCurrentHour(utcDate)).toBe(1);
  });

  it('menangani konversi tanggal DB dan hari akhir pekan tanpa pergeseran', () => {
    const dbDate = wibDateStringToDbDate('2026-12-05'); // Sabtu
    expect(dbDateToWibDateString(dbDate)).toBe('2026-12-05');
    expect(isWibWeekend('2026-12-05')).toBe(true); // Sabtu
    expect(isWibWeekend('2026-12-06')).toBe(true); // Minggu
    expect(isWibWeekend('2026-12-07')).toBe(false); // Senin
    expect(addDaysToWibDateString('2026-12-05', 2)).toBe('2026-12-07');
  });
});
