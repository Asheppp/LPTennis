import { describe, expect, it } from 'vitest';
import { keCsv, namaBerkasCsv, selCsv } from '@/lib/admin/csv';

describe('selCsv', () => {
  it('mengutip koma, kutip, dan baris baru', () => {
    expect(selCsv('a,b')).toBe('"a,b"');
    expect(selCsv('kata "kutip"')).toBe('"kata ""kutip"""');
    expect(selCsv('dua\nbaris')).toBe('"dua\nbaris"');
  });

  it('menetralkan awalan rumus spreadsheet', () => {
    expect(selCsv('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(selCsv('+62812')).toBe(`"'+62812"`);
    expect(selCsv('@SUM')).toBe(`"'@SUM"`);
  });

  it('angka, boolean, dan kosong', () => {
    expect(selCsv(-5)).toBe('-5');
    expect(selCsv(12.5)).toBe('12.5');
    expect(selCsv(Number.NaN)).toBe('');
    expect(selCsv(true)).toBe('ya');
    expect(selCsv(null)).toBe('');
  });
});

describe('keCsv', () => {
  it('menulis BOM, kepala, dan baris CRLF', () => {
    const csv = keCsv(
      [
        { judul: 'Nama', nilai: (b: { n: string; j: number }) => b.n },
        { judul: 'Jumlah', nilai: (b) => b.j },
      ],
      [
        { n: 'Budi', j: 2 },
        { n: 'Sari, S.Pd', j: 0 },
      ],
    );
    expect(csv).toBe('\uFEFFNama,Jumlah\r\nBudi,2\r\n"Sari, S.Pd",0\r\n');
  });
});

describe('namaBerkasCsv', () => {
  it('menyertakan rentang dan membuang karakter aneh', () => {
    expect(namaBerkasCsv('booking', '2026-12-01', '2026-12-07')).toBe(
      'lptennis-booking-2026-12-01_2026-12-07.csv',
    );
    expect(namaBerkasCsv('ring/kasan', '2026-12-09', '2026-12-09')).toBe('lptennis-ringkasan-2026-12-09.csv');
    expect(namaBerkasCsv('pemesan')).toBe('lptennis-pemesan.csv');
  });
});
