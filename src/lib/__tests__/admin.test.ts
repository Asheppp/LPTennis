// @vitest-environment node
import { afterAll, describe, expect, it, vi } from 'vitest';
import { refundBookingByAdmin, updateFeaturedHeroVenues, updateVenueByAdmin } from '@/lib/admin';
import { createAtomicBooking, processPaymentWebhook } from '@/lib/booking';
import { MitraError } from '@/lib/mitra';
import { prisma } from '@/lib/prisma';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';
import { getHeroFeaturedVenues } from '@/lib/venues';

describe('Admin operations (A-01 s/d A-05)', () => {
  const createdBookingCodes: string[] = [];

  afterAll(async () => {
    if (createdBookingCodes.length > 0) {
      await prisma.booking.deleteMany({
        where: { kode: { in: createdBookingCodes } },
      });
    }
    await prisma.$disconnect();
  });

  it('mengubah urutan venue unggulan hero (4-6 venue) dan menolak daftar di bawah 4', async () => {
    const venues = await prisma.venue.findMany({
      where: { slug: { in: ['venue-a', 'venue-b', 'venue-c', 'venue-d', 'venue-e'] } },
    });
    const bySlug = new Map(venues.map((v) => [v.slug, v.id]));
    const originalIds = ['venue-a', 'venue-b', 'venue-c', 'venue-d', 'venue-e'].map((s) =>
      bySlug.get(s)!,
    );
    const reorderedIds = ['venue-b', 'venue-a', 'venue-c', 'venue-d', 'venue-e'].map((s) =>
      bySlug.get(s)!,
    );

    await expect(
      updateFeaturedHeroVenues({ orderedVenueIds: originalIds.slice(0, 3) }),
    ).rejects.toThrow();

    const unverified = await prisma.venue.findUnique({
      where: { slug: 'info-lapangan-gajahmungkur' },
    });
    if (unverified) {
      await expect(
        updateFeaturedHeroVenues({
          orderedVenueIds: [...originalIds.slice(0, 3), unverified.id],
        }),
      ).rejects.toThrow(MitraError);
    }

    await updateFeaturedHeroVenues({ orderedVenueIds: reorderedIds });
    const slidesAfter = await getHeroFeaturedVenues();
    expect(slidesAfter[0]?.slug).toBe('venue-b');

    // Kembalikan ke urutan semula [Venue A..E]
    await updateFeaturedHeroVenues({ orderedVenueIds: originalIds });
    const restored = await getHeroFeaturedVenues();
    expect(restored[0]?.slug).toBe('venue-a');
  });

  it('memproses refund transaksi lunas dan melepas slot kembali', async () => {
    const venue = await prisma.venue.findUnique({
      where: { slug: 'venue-f' },
      include: { courts: true },
    });
    expect(venue?.courts[0]).not.toBeNull();
    if (!venue || !venue.courts[0]) return;

    const targetDate = addDaysToWibDateString(getWibTodayString(), 5);
    const booking = await createAtomicBooking({
      venueSlug: 'venue-f',
      courtId: venue.courts[0].id,
      tanggal: targetDate,
      hours: [15],
      addons: [],
      pemesanNama: 'Uji Refund',
      pemesanNoWa: '081234560088',
      metode: 'qris',
    });
    createdBookingCodes.push(booking.kode);

    await processPaymentWebhook({
      bookingCode: booking.kode,
      gatewayRef: booking.gatewayRef,
      status: 'PAID',
    });

    const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    await refundBookingByAdmin({
      bookingId: booking.bookingId,
      alasan: 'Hujan deras / jadwal dibatalkan',
    });
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();

    const afterRefund = await prisma.booking.findUnique({
      where: { kode: booking.kode },
      include: { payment: true, slots: true },
    });
    expect(afterRefund?.status).toBe('batal');
    expect(afterRefund?.payment?.status).toBe('refund');
    expect(afterRefund?.slots).toHaveLength(0);
  });

  it('mengatur komisi dan skema biaya venue per venue', async () => {
    const venueA = await prisma.venue.findUnique({ where: { slug: 'venue-a' } });
    expect(venueA).not.toBeNull();
    if (!venueA) return;

    const updated = await updateVenueByAdmin({
      venueId: venueA.id,
      komisiPersen: 12,
    });
    expect(updated.komisiPersen).toBe(12);

    // Kembalikan ke 10%
    await updateVenueByAdmin({
      venueId: venueA.id,
      komisiPersen: 10,
    });
  });
});
