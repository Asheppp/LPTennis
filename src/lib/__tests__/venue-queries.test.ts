// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import {
  getHeroFeaturedVenues,
  getVenueDetailBySlug,
  parseVenueSearchParams,
  queryVenuesWithAvailability,
} from '@/lib/venues';

describe('Venue search & detail queries', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('menyaring venue berdasarkan kecamatan, permukaan, tipe indoor/outdoor, dan fasilitas', async () => {
    const byKecamatan = await queryVenuesWithAvailability(
      parseVenueSearchParams({ area: 'Banyumanik' }),
    );
    expect(byKecamatan.map((v) => v.slug)).toEqual(['venue-a']);

    const byClay = await queryVenuesWithAvailability(parseVenueSearchParams({ permukaan: 'clay' }));
    expect(byClay.map((v) => v.slug)).toEqual(['venue-c']);

    const byIndoor = await queryVenuesWithAvailability(parseVenueSearchParams({ tipe: 'indoor' }));
    expect(byIndoor.some((v) => v.slug === 'venue-b')).toBe(true);
    expect(byIndoor.some((v) => v.slug === 'venue-c')).toBe(false);

    const byFacility = await queryVenuesWithAvailability(
      parseVenueSearchParams({ fasilitas: 'sewa-raket,shower' }),
    );
    expect(byFacility.length).toBeGreaterThanOrEqual(2);
    for (const v of byFacility) {
      const slugs = v.facilities.map((f) => f.slug);
      expect(slugs).toContain('sewa-raket');
      expect(slugs).toContain('shower');
    }
  });

  it('mengurutkan venue berdasarkan harga terendah', async () => {
    const sorted = await queryVenuesWithAvailability(
      parseVenueSearchParams({ urut: 'harga_terendah' }),
    );
    expect(sorted.length).toBe(6);
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i]!.startingPrice).toBeGreaterThanOrEqual(sorted[i - 1]!.startingPrice);
    }
  });

  it('mengembalikan detail venue terverifikasi dan menyembunyikan info_saja yang belum terverifikasi', async () => {
    const venueA = await getVenueDetailBySlug('venue-a');
    expect(venueA).not.toBeNull();
    expect(venueA?.nama).toBe('[Venue A]');
    expect(venueA?.scheduleDays).toHaveLength(7);
    expect(venueA?.kontakResmi).toBe('628110000001');

    const unverified = await getVenueDetailBySlug('info-lapangan-gajahmungkur');
    expect(unverified).toBeNull();

    const heroSlides = await getHeroFeaturedVenues();
    expect(heroSlides).toHaveLength(5);
    expect(heroSlides[0]?.slug).toBe('venue-a');
  });
});
