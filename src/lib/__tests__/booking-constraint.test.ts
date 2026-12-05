// @vitest-environment node
import { Prisma } from '@prisma/client';
import { afterAll, describe, expect, it } from 'vitest';
import { prisma } from '@/lib/prisma';
import { addDaysToWibDateString, getWibTodayString, wibDateStringToDbDate } from '@/lib/timezone';

describe('Database constraint & seed verification', () => {
  const createdBookingCodes: string[] = [];

  afterAll(async () => {
    if (createdBookingCodes.length > 0) {
      await prisma.booking.deleteMany({
        where: { kode: { in: createdBookingCodes } },
      });
    }
    await prisma.$disconnect();
  });

  it('memiliki 6 venue mitra terverifikasi ([Venue A]..[Venue F]) dan 5 venue unggulan terurut', async () => {
    const mitraVenues = await prisma.venue.findMany({
      where: { status: 'mitra', terverifikasi: true },
      orderBy: { slug: 'asc' },
      include: { courts: true, photos: true },
    });

    expect(mitraVenues).toHaveLength(6);
    for (const venue of mitraVenues) {
      expect(venue.courts.length).toBeGreaterThanOrEqual(2);
      expect(venue.photos.length).toBeGreaterThanOrEqual(4);
    }

    const heroVenues = await prisma.venue.findMany({
      where: { status: 'mitra', terverifikasi: true, unggulan: true },
      orderBy: { urutanUnggulan: 'asc' },
    });
    expect(heroVenues.map((v) => v.urutanUnggulan)).toEqual([1, 2, 3, 4, 5]);
  });

  it('menolak booking ganda pada (court_id, tanggal, jam) yang sama dengan unique constraint P2002', async () => {
    const court = await prisma.court.findFirst({
      where: { venue: { slug: 'venue-b' } },
      include: { venue: true },
    });
    expect(court).not.toBeNull();
    if (!court) return;

    const testDateStr = addDaysToWibDateString(getWibTodayString(), 5);
    const testDate = wibDateStringToDbDate(testDateStr);
    const code1 = `TEST-LOCK-1-${Date.now()}`;
    const code2 = `TEST-LOCK-2-${Date.now()}`;
    createdBookingCodes.push(code1, code2);

    const booking1 = await prisma.booking.create({
      data: {
        kode: code1,
        pemesanNama: 'Uji Pertama',
        pemesanNoWa: '628111111111',
        venueId: court.venueId,
        courtId: court.id,
        tanggal: testDate,
        status: 'dikunci',
        total: 150000,
        dikunciSampai: new Date(Date.now() + 15 * 60 * 1000),
        slots: {
          create: [
            {
              courtId: court.id,
              tanggal: testDate,
              jam: 20,
              harga: 150000,
              isPrimeTime: true,
            },
          ],
        },
      },
    });
    expect(booking1.kode).toBe(code1);

    let caughtError: unknown;
    try {
      await prisma.booking.create({
        data: {
          kode: code2,
          pemesanNama: 'Uji Kedua',
          pemesanNoWa: '628222222222',
          venueId: court.venueId,
          courtId: court.id,
          tanggal: testDate,
          status: 'dikunci',
          total: 150000,
          dikunciSampai: new Date(Date.now() + 15 * 60 * 1000),
          slots: {
            create: [
              {
                courtId: court.id,
                tanggal: testDate,
                jam: 20,
                harga: 150000,
                isPrimeTime: true,
              },
            ],
          },
        },
      });
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    if (caughtError instanceof Prisma.PrismaClientKnownRequestError) {
      expect(caughtError.code).toBe('P2002');
    }
  });
});
