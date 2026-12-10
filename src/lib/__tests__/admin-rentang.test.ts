import { describe, expect, it } from 'vitest';
import {
  bacaBulan,
  daftarBulan,
  geserBulan,
  labelBulan,
  rentangBulan,
  bacaFilter,
  bacaRentang,
  formatPerubahan,
  hitungPerubahan,
  labelRentang,
  paramRekap,
  periodeSebelumnya,
  rentangPreset,
} from '@/lib/admin/rentang';

const HARI_INI = '2026-12-10';

describe('perubahan persen dibanding periode sebelumnya', () => {
  it('menghitung naik dan turun dengan satu desimal', () => {
    expect(hitungPerubahan(118, 100)).toEqual({ persen: 18, arah: 'naik' });
    expect(hitungPerubahan(12480, 10560)).toEqual({ persen: 18.2, arah: 'naik' });
    expect(hitungPerubahan(80, 100)).toEqual({ persen: -20, arah: 'turun' });
  });

  it('di bawah ±1% dianggap tetap', () => {
    expect(hitungPerubahan(1005, 1000).arah).toBe('tetap');
    expect(hitungPerubahan(995, 1000).arah).toBe('tetap');
    expect(hitungPerubahan(990, 1000).arah).toBe('turun');
  });

  it('dari nol: tetap bila masih nol, "baru" bila muncul angka', () => {
    expect(hitungPerubahan(0, 0)).toEqual({ persen: 0, arah: 'tetap' });
    expect(hitungPerubahan(5, 0)).toEqual({ persen: null, arah: 'baru' });
    expect(hitungPerubahan(null, 4).arah).toBe('kosong');
  });

  it('format memakai tanda +/− dan koma desimal', () => {
    expect(formatPerubahan(hitungPerubahan(12480, 10560))).toBe('+18,2%');
    expect(formatPerubahan(hitungPerubahan(80, 100))).toBe('−20%');
    expect(formatPerubahan(hitungPerubahan(5, 0))).toBe('baru');
  });
});

describe('rentang tanggal', () => {
  it('preset dihitung dari hari ini WIB', () => {
    expect(rentangPreset('7-hari', HARI_INI)).toEqual({ dari: '2026-12-04', sampai: HARI_INI });
    expect(rentangPreset('bulan-lalu', HARI_INI)).toEqual({
      dari: '2026-11-01',
      sampai: '2026-11-30',
    });
    expect(rentangPreset('tahun-ini', '2026-03-01').dari).toBe('2026-01-01');
    expect(rentangPreset('bulan-lalu', '2026-01-15')).toEqual({
      dari: '2025-12-01',
      sampai: '2025-12-31',
    });
  });

  it('membaca URL: preset, rentang kustom, dan bawaan 7 hari untuk nilai tidak valid', () => {
    expect(bacaRentang({ rentang: '30-hari' }, HARI_INI)).toMatchObject({
      dari: '2026-11-11',
      preset: '30-hari',
      banding: true,
    });
    expect(
      bacaRentang({ dari: '2026-12-01', sampai: '2026-12-07', banding: '0' }, HARI_INI),
    ).toEqual({ dari: '2026-12-01', sampai: '2026-12-07', preset: 'kustom', banding: false });
    expect(bacaRentang({ dari: '2026-12-09', sampai: '2026-12-01' }, HARI_INI).preset).toBe(
      '7-hari',
    );
    expect(bacaRentang({ dari: '2026-02-30', sampai: '2026-03-01' }, HARI_INI).preset).toBe(
      '7-hari',
    );
  });

  it('periode sebelumnya sama panjang dan tepat sebelum rentang', () => {
    expect(periodeSebelumnya('2026-12-04', '2026-12-10')).toEqual({
      dari: '2026-11-27',
      sampai: '2026-12-03',
    });
    expect(periodeSebelumnya('2026-12-10', '2026-12-10')).toEqual({
      dari: '2026-12-09',
      sampai: '2026-12-09',
    });
  });

  it('label rentang', () => {
    expect(labelRentang('2026-12-01', '2026-12-07')).toBe('1 Des – 7 Des 2026');
    expect(labelRentang('2025-12-25', '2026-01-02')).toBe('25 Des 2025 – 2 Jan 2026');
    expect(labelRentang('2026-12-09', '2026-12-09')).toBe('9 Des 2026');
  });
});

describe('filter global di URL', () => {
  it('hanya menerima nilai yang aman dan membuang duplikat', () => {
    const f = bacaFilter({
      venue: '6f1c2a5e-1b2c-4d3e-8f9a-0b1c2d3e4f5a,bukan-uuid',
      perangkat: 'hp,hp,jam-tangan',
      sumber: 'Instagram,<script>',
      kecamatan: 'Tembalang',
    });
    expect(f).toEqual({
      venue: ['6f1c2a5e-1b2c-4d3e-8f9a-0b1c2d3e4f5a'],
      kecamatan: ['Tembalang'],
      perangkat: ['hp'],
      sumber: ['Instagram'],
    });
  });

  it('paramRekap menyimpan rentang dan filter supaya tampilan bisa dibagikan', () => {
    const r = bacaRentang({ rentang: '7-hari' }, HARI_INI);
    const p = paramRekap(r, { venue: [], kecamatan: ['Tembalang'], perangkat: [], sumber: [] });
    expect(p.toString()).toBe('rentang=7-hari&kecamatan=Tembalang');
  });
});

describe('bulan untuk pencairan dan laporan', () => {
  it('bawaan bulan lalu, menolak bulan depan dan format salah', () => {
    expect(bacaBulan(undefined, '2026-12-10')).toBe('2026-11');
    expect(bacaBulan('2027-01', '2026-12-10')).toBe('2026-11');
    expect(bacaBulan('2026-13', '2026-12-10')).toBe('2026-11');
    expect(bacaBulan('2026-12', '2026-12-10')).toBe('2026-12');
    expect(bacaBulan('2026-01', '2026-01-05')).toBe('2026-01');
    expect(bacaBulan(undefined, '2026-01-05')).toBe('2025-12');
  });

  it('rentang bulan termasuk tahun kabisat', () => {
    expect(rentangBulan('2026-11')).toEqual({ dari: '2026-11-01', sampai: '2026-11-30' });
    expect(rentangBulan('2028-02')).toEqual({ dari: '2028-02-01', sampai: '2028-02-29' });
    expect(rentangBulan('2026-12')).toEqual({ dari: '2026-12-01', sampai: '2026-12-31' });
  });

  it('label dan daftar bulan', () => {
    expect(labelBulan('2026-11')).toBe('November 2026');
    expect(geserBulan('2026-01', -1)).toBe('2025-12');
    expect(daftarBulan('2026-02-03', 3)).toEqual(['2026-02', '2026-01', '2025-12']);
  });
});
