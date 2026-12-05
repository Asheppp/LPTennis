// @vitest-environment node
import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  BookingError,
  createAtomicBooking,
  processPaymentWebhook,
  releaseExpiredSlotLocks,
} from '@/lib/booking';
import { prisma } from '@/lib/prisma';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';

describe('Booking atomik, kunci slot 15 menit, dan webhook pembayaran', () => {
  const createdCodes: string[] = [];

  afterAll(async () => {
    if (createdCodes.length > 0) {
      await prisma.booking.deleteMany({
        where: { kode: { in: createdCodes } },
      });
    }
    await prisma.$disconnect();
  });

  it('menghitung total di server dan hanya meloloskan satu booking saat dua request bersamaan memilih slot sama', async () => {
    const venue = await prisma.venue.findUnique({
      where: { slug: 'venue-c' },
      include: { courts: true, addons: true },
    });
    expect(venue).not.toBeNull();
    if (!venue || !venue.courts[0] || !venue.addons[0]) return;

    const targetDate = addDaysToWibDateString(getWibTodayString(), 3);
    const courtId = venue.courts[0].id;
    const addon = venue.addons[0];

    const payloadA = {
      venueSlug: 'venue-c',
      courtId,
      tanggal: targetDate,
      hours: [15],
      addons: [{ addonId: addon.id, qty: 2 }],
      pemesanNama: 'Pemain Satu',
      pemesanNoWa: '081234500001',
      pemesanEmail: 'satu@example.com',
      metode: 'qris' as const,
    };

    const payloadB = {
      ...payloadA,
      pemesanNama: 'Pemain Dua',
      pemesanNoWa: '081234500002',
    };

    const results = await Promise.allSettled([
      createAtomicBooking(payloadA),
      createAtomicBooking(payloadB),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const success = fulfilled[0]!.value;
    createdCodes.push(success.kode);

    // Server menghitung harga slot + 2 × addon
    expect(success.total).toBeGreaterThan(addon.harga * 2);

    const err = rejected[0]!.reason;
    expect(err).toBeInstanceOf(BookingError);
    if (err instanceof BookingError) {
      expect(err.statusCode).toBe(409);
    }

    // Webhook pembayaran menandai lunas & memanggil Notifier console.info
    const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const webhookRes = await processPaymentWebhook({
      bookingCode: success.kode,
      gatewayRef: success.gatewayRef,
      status: 'PAID',
    });

    expect(webhookRes.paid).toBe(true);
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();

    const paidBooking = await prisma.booking.findUnique({
      where: { kode: success.kode },
      include: { payment: true },
    });
    expect(paidBooking?.status).toBe('lunas');
    expect(paidBooking?.dikunciSampai).toBeNull();
    expect(paidBooking?.payment?.status).toBe('lunas');
  });

  it('melepas slot yang kuncinya sudah kedaluwarsa sehingga bisa dipesan ulang', async () => {
    const venue = await prisma.venue.findUnique({
      where: { slug: 'venue-d' },
      include: { courts: true },
    });
    expect(venue).not.toBeNull();
    if (!venue || !venue.courts[0]) return;

    const targetDate = addDaysToWibDateString(getWibTodayString(), 4);
    const courtId = venue.courts[0].id;

    const first = await createAtomicBooking({
      venueSlug: 'venue-d',
      courtId,
      tanggal: targetDate,
      hours: [19],
      addons: [],
      pemesanNama: 'Pemesan Kedaluwarsa',
      pemesanNoWa: '081234500003',
      metode: 'va',
    });
    createdCodes.push(first.kode);

    // Simulasikan waktu kunci 15 menit sudah lewat
    await prisma.booking.update({
      where: { kode: first.kode },
      data: { dikunciSampai: new Date(Date.now() - 60_000) },
    });

    const releasedCount = await releaseExpiredSlotLocks(prisma, new Date());
    expect(releasedCount).toBeGreaterThanOrEqual(1);

    const expiredRecord = await prisma.booking.findUnique({
      where: { kode: first.kode },
      include: { payment: true, slots: true },
    });
    expect(expiredRecord?.status).toBe('batal');
    expect(expiredRecord?.payment?.status).toBe('kedaluwarsa');
    expect(expiredRecord?.slots).toHaveLength(0);

    // Slot jam 19.00 sekarang bisa dibooking lagi oleh pengguna baru
    const second = await createAtomicBooking({
      venueSlug: 'venue-d',
      courtId,
      tanggal: targetDate,
      hours: [19],
      addons: [],
      pemesanNama: 'Pemesan Baru',
      pemesanNoWa: '081234500004',
      metode: 'ewallet',
    });
    createdCodes.push(second.kode);
    expect(second.kode).not.toBe(first.kode);
  });
});
