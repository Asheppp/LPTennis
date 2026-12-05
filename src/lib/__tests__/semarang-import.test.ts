// @vitest-environment node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { BookingError, createAtomicBooking } from '@/lib/booking';
import { prisma } from '@/lib/prisma';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';
import { seedSemarangVenues } from '../../../prisma/seed-venues-semarang';

describe('Import venue Semarang & penolakan booking non-mitra', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('menjalankan seed Semarang dua kali secara idempoten tanpa duplikasi venue maupun lapangan', async () => {
    const raw = readFileSync(
      path.join(process.cwd(), 'prisma', 'data', 'venues-semarang.json'),
      'utf-8',
    );
    const parsed = JSON.parse(raw) as { venues: Array<{ slug: string }> };
    const expectedSlugs = parsed.venues.map((v) => v.slug);

    const firstCount = await seedSemarangVenues(prisma);
    const secondCount = await seedSemarangVenues(prisma);

    expect(firstCount).toBe(19);
    expect(secondCount).toBe(19);

    const seededVenues = await prisma.venue.findMany({
      where: { slug: { in: expectedSlugs } },
      include: {
        courts: { include: { priceRules: true } },
        addons: true,
        photos: true,
      },
    });

    expect(seededVenues).toHaveLength(19);
    for (const v of seededVenues) {
      expect(v.bisaBooking).toBe(false);
      expect(v.terverifikasi).toBe(false);
      expect(v.kontakResmi).toBeNull();
      expect(v.addons).toHaveLength(0);
      expect(v.photos).toHaveLength(0);
      for (const c of v.courts) {
        expect(c.priceRules).toHaveLength(0);
      }
    }

    const onosant = seededVenues.find((v) => v.slug === 'onosant-tennis-court');
    expect(onosant?.courts).toHaveLength(6);
  });

  it('menolak pembuatan booking untuk venue dengan bisaBooking = false', async () => {
    const onosant = await prisma.venue.findUnique({
      where: { slug: 'onosant-tennis-court' },
      include: { courts: true },
    });
    expect(onosant).not.toBeNull();
    expect(onosant?.bisaBooking).toBe(false);
    expect(onosant?.courts.length).toBeGreaterThan(0);

    const targetDate = addDaysToWibDateString(getWibTodayString(), 2);

    await expect(
      createAtomicBooking({
        venueSlug: 'onosant-tennis-court',
        courtId: onosant!.courts[0]!.id,
        tanggal: targetDate,
        hours: [10],
        addons: [],
        pemesanNama: 'Tester Non Mitra',
        pemesanNoWa: '081234500099',
        metode: 'qris',
      }),
    ).rejects.toThrowError(BookingError);

    try {
      await createAtomicBooking({
        venueSlug: 'onosant-tennis-court',
        courtId: onosant!.courts[0]!.id,
        tanggal: targetDate,
        hours: [10],
        addons: [],
        pemesanNama: 'Tester Non Mitra',
        pemesanNoWa: '081234500099',
        metode: 'qris',
      });
    } catch (error) {
      expect(error).toBeInstanceOf(BookingError);
      if (error instanceof BookingError) {
        expect(error.statusCode).toBe(400);
        expect(error.message).toContain('belum bisa dibooking online');
      }
    }
  });
});
