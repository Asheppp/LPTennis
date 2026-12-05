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

  it('menampilkan venue belum bermitra saat booking=semua dengan venue bisa booking di urutan atas', async () => {
    const onlyBookable = await queryVenuesWithAvailability(parseVenueSearchParams({}));
    expect(onlyBookable.length).toBe(6);
    expect(onlyBookable.every((v) => v.bisaBooking)).toBe(true);

    const allVenues = await queryVenuesWithAvailability(
      parseVenueSearchParams({ booking: 'semua' }),
    );
    expect(allVenues.length).toBeGreaterThanOrEqual(25);

    const firstNonBookableIdx = allVenues.findIndex((v) => !v.bisaBooking);
    expect(firstNonBookableIdx).toBeGreaterThan(0);
    for (let i = 0; i < firstNonBookableIdx; i++) {
      expect(allVenues[i]?.bisaBooking).toBe(true);
    }
    for (let i = firstNonBookableIdx; i < allVenues.length; i++) {
      expect(allVenues[i]?.bisaBooking).toBe(false);
    }

    const onosant = allVenues.find((v) => v.slug === 'onosant-tennis-court');
    expect(onosant).toBeDefined();
    expect(onosant?.bisaBooking).toBe(false);
    expect(onosant?.coverPhotoUrl).toBeNull();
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

  it('mengembalikan detail venue terverifikasi dan data info_saja tanpa kontak/jadwal', async () => {
    const venueA = await getVenueDetailBySlug('venue-a');
    expect(venueA).not.toBeNull();
    expect(venueA?.nama).toBe('[Venue A]');
    expect(venueA?.scheduleDays).toHaveLength(7);
    expect(venueA?.kontakResmi).toBe('628110000001');
    expect(venueA?.bisaBooking).toBe(true);

    const onosant = await getVenueDetailBySlug('onosant-tennis-court');
    expect(onosant).not.toBeNull();
    expect(onosant?.bisaBooking).toBe(false);
    expect(onosant?.terverifikasi).toBe(false);
    expect(onosant?.kontakResmi).toBeNull();
    expect(onosant?.scheduleDays).toEqual([]);
    expect(onosant?.googlePlaceId).toBe('ChIJjVVyuBeNcC4RVl4O-7OCBbo');
    expect(onosant?.courts).toHaveLength(6);

    const heroSlides = await getHeroFeaturedVenues();
    expect(heroSlides).toHaveLength(5);
    expect(heroSlides[0]?.slug).toBe('venue-a');
  });
});
