// @vitest-environment node
import { afterAll, describe, expect, it } from 'vitest';
import { BookingError, createAtomicBooking } from '@/lib/booking';
import {
  checkInBooking,
  createSlotBlock,
  createWalkInBooking,
  MitraError,
  removeSlotBlock,
} from '@/lib/mitra';
import { prisma } from '@/lib/prisma';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';

describe('Dashboard Mitra & sinkronisasi jadwal pemain', () => {
  const createdBookingCodes: string[] = [];
  const createdBlockIds: string[] = [];

  afterAll(async () => {
    if (createdBookingCodes.length > 0) {
      await prisma.booking.deleteMany({
        where: { kode: { in: createdBookingCodes } },
      });
    }
    if (createdBlockIds.length > 0) {
      await prisma.slotBlock.deleteMany({
        where: { id: { in: createdBlockIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('menolak mitra yang mencoba mengelola venue milik mitra lain (403)', async () => {
    const [mitraTimur, venueA] = await Promise.all([
      prisma.user.findUnique({ where: { email: 'mitra-timur@lptennis.id' } }),
      prisma.venue.findUnique({ where: { slug: 'venue-a' }, include: { courts: true } }),
    ]);

    expect(mitraTimur).not.toBeNull();
    expect(venueA?.courts[0]).not.toBeNull();
    if (!mitraTimur || !venueA || !venueA.courts[0]) return;

    await expect(
      createWalkInBooking(mitraTimur.id, {
        venueId: venueA.id,
        courtId: venueA.courts[0].id,
        tanggal: addDaysToWibDateString(getWibTodayString(), 5),
        hours: [10],
        pemesanNama: 'Penyusup',
        pemesanNoWa: '081234567890',
        metode: 'tunai',
        sudahBayar: true,
      }),
    ).rejects.toThrow(MitraError);
  });

  it('walk-in langsung mengunci slot di booking_slots sehingga pemain online ditolak, dan mendukung check-in QR', async () => {
    const [mitraUtama, venueA] = await Promise.all([
      prisma.user.findUnique({ where: { email: 'mitra@lptennis.id' } }),
      prisma.venue.findUnique({ where: { slug: 'venue-a' }, include: { courts: true } }),
    ]);

    expect(mitraUtama).not.toBeNull();
    expect(venueA?.courts[0]).not.toBeNull();
    if (!mitraUtama || !venueA || !venueA.courts[0]) return;

    const targetDate = addDaysToWibDateString(getWibTodayString(), 5);
    const courtId = venueA.courts[0].id;

    const walkIn = await createWalkInBooking(mitraUtama.id, {
      venueId: venueA.id,
      courtId,
      tanggal: targetDate,
      hours: [14],
      pemesanNama: 'Tamu Walk-in',
      pemesanNoWa: '081200001111',
      metode: 'tunai',
      sudahBayar: true,
    });
    createdBookingCodes.push(walkIn.kode);
    expect(walkIn.status).toBe('lunas');
    expect(walkIn.sumber).toBe('walk_in');

    // Pemain online mencoba jam yang sama -> ditolak 409
    await expect(
      createAtomicBooking({
        venueSlug: 'venue-a',
        courtId,
        tanggal: targetDate,
        hours: [14],
        addons: [],
        pemesanNama: 'Pemain Online',
        pemesanNoWa: '081200002222',
        metode: 'qris',
      }),
    ).rejects.toThrow(BookingError);

    // Check-in via payload QR JSON
    const checkedIn = await checkInBooking(mitraUtama.id, {
      venueId: venueA.id,
      codeOrQr: JSON.stringify({ kode: walkIn.kode }),
    });
    expect(checkedIn.status).toBe('selesai');
    expect(checkedIn.checkedInAt).not.toBeNull();

    // Uji blokir slot mencegah booking online
    const block = await createSlotBlock(mitraUtama.id, {
      venueId: venueA.id,
      courtId,
      tanggal: targetDate,
      jamMulai: 11,
      jamSelesai: 13,
      alasan: 'Perawatan net',
    });
    createdBlockIds.push(block.id);

    await expect(
      createAtomicBooking({
        venueSlug: 'venue-a',
        courtId,
        tanggal: targetDate,
        hours: [11],
        addons: [],
        pemesanNama: 'Pemain Online Blokir',
        pemesanNoWa: '081200003333',
        metode: 'qris',
      }),
    ).rejects.toThrow(BookingError);

    await removeSlotBlock(mitraUtama.id, block.id);
  });
});
