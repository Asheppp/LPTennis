import { describe, expect, it } from 'vitest';
import { formatJam, formatRentangJam, formatRupiah } from '@/lib/format';

describe('format utilities', () => {
  it('memformat rupiah sesuai aturan Indonesia', () => {
    expect(formatRupiah(150000)).toBe('Rp 150.000');
    expect(formatRupiah(0)).toBe('Rp 0');
    expect(formatRupiah(1250000)).toBe('Rp 1.250.000');
  });

  it('memformat jam ke format titik dua digit', () => {
    expect(formatJam(6)).toBe('06.00');
    expect(formatJam(19)).toBe('19.00');
    expect(formatJam(24)).toBe('00.00');
  });

  it('memformat rentang jam dengan benar', () => {
    expect(formatRentangJam(6, 22)).toBe('06.00 – 22.00');
  });
});
