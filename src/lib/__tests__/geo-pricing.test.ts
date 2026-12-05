// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  estimateTravelMinutes,
  formatDistanceKm,
  haversineDistanceKm,
  SEMARANG_CENTER,
} from '@/lib/geo';
import { resolveSlotPrice, type PriceRuleLike } from '@/lib/pricing';
import { buildVenueSearchQuery, parseVenueSearchParams } from '@/lib/venues';

describe('geo & pricing utilities', () => {
  it('menghitung jarak Haversine dan perkiraan waktu tempuh dengan benar', () => {
    const distance = haversineDistanceKm(
      SEMARANG_CENTER.lat,
      SEMARANG_CENTER.lng,
      -7.0642,
      110.4136,
    );
    expect(distance).toBeGreaterThan(7);
    expect(distance).toBeLessThan(10);
    expect(formatDistanceKm(3.24)).toBe('3,2 km');

    const { motorMin, carMin } = estimateTravelMinutes(distance);
    expect(motorMin).toBeGreaterThan(0);
    expect(carMin).toBeGreaterThanOrEqual(motorMin);
  });

  it('menghitung harga off-peak dan prime time sesuai price_rules', () => {
    const rules: PriceRuleLike[] = [
      { hari: 'weekday', jamMulai: 6, jamSelesai: 16, hargaPerJam: 110000, isPrimeTime: false },
      { hari: 'weekday', jamMulai: 16, jamSelesai: 22, hargaPerJam: 150000, isPrimeTime: true },
      { hari: 'weekend', jamMulai: 6, jamSelesai: 22, hargaPerJam: 150000, isPrimeTime: true },
    ];

    expect(resolveSlotPrice(rules, false, 10)).toEqual({ harga: 110000, isPrimeTime: false });
    expect(resolveSlotPrice(rules, false, 16)).toEqual({ harga: 150000, isPrimeTime: true });
    expect(resolveSlotPrice(rules, true, 9)).toEqual({ harga: 150000, isPrimeTime: true });
    expect(resolveSlotPrice(rules, false, 23)).toBeNull();
  });

  it('mengurai dan menyimpan filter & urutan pencarian di query string URL', () => {
    const parsed = parseVenueSearchParams(
      {
        area: 'Banyumanik',
        jam: '19',
        permukaan: 'hard_court',
        tipe: 'indoor',
        fasilitas: 'parkir-mobil,shower',
        urut: 'harga_terendah',
      },
      '2026-12-05',
    );

    expect(parsed.area).toBe('Banyumanik');
    expect(parsed.jam).toBe(19);
    expect(parsed.permukaan).toBe('hard_court');
    expect(parsed.tipe).toBe('indoor');
    expect(parsed.fasilitas).toEqual(['parkir-mobil', 'shower']);
    expect(parsed.urut).toBe('harga_terendah');

    const qs = buildVenueSearchQuery(parsed, '2026-12-05');
    expect(qs).toContain('area=Banyumanik');
    expect(qs).toContain('jam=19');
    expect(qs).toContain('permukaan=hard_court');
    expect(qs).toContain('tipe=indoor');
    expect(qs).toContain('fasilitas=parkir-mobil%2Cshower');
    expect(qs).toContain('urut=harga_terendah');
  });
});
