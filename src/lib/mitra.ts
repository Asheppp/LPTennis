/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- kode lama berbasis Prisma, diganti store di bagian 4 (mitra) dan 5 (admin).
import {
  BookingSource,
  BookingStatus,
  CourtSurface,
  DayType,
  PaymentMethod,
  PaymentStatus,
  PhotoCategory,
  Prisma,
} from '@prisma/client';
import { z } from 'zod';
import { normalizeWaNumber, releaseExpiredSlotLocks } from './booking';
import { formatJam } from './format';
import { resolveSlotPrice } from './pricing';
import { prisma } from './prisma';
import {
  dbDateToWibDateString,
  getWibTodayString,
  isWibWeekend,
  wibDateStringToDbDate,
} from './timezone';

export class MitraError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'MitraError';
  }
}

export const walkInSchema = z.object({
  venueId: z.string().min(1),
  courtId: z.string().min(1),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hours: z.array(z.number().int().min(0).max(23)).min(1, 'Pilih minimal 1 jam.'),
  pemesanNama: z.string().trim().min(2, 'Nama pemesan minimal 2 karakter.').max(80),
  pemesanNoWa: z
    .string()
    .trim()
    .regex(/^[0-9+\s-]{8,18}$/, 'Nomor WhatsApp tidak valid.'),
  metode: z.enum(['tunai', 'qris', 'ewallet', 'va']).default('tunai'),
  sudahBayar: z.boolean().default(true),
  bookingRutin: z.boolean().default(false),
});

export const slotBlockSchema = z
  .object({
    venueId: z.string().min(1),
    courtId: z.string().min(1),
    tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    jamMulai: z.number().int().min(0).max(22),
    jamSelesai: z.number().int().min(1).max(23),
    alasan: z.string().trim().min(2, 'Alasan blokir wajib diisi.').max(120),
  })
  .refine((d) => d.jamSelesai > d.jamMulai, {
    message: 'Jam selesai harus lebih besar dari jam mulai.',
  });

export const checkInSchema = z.object({
  venueId: z.string().min(1),
  codeOrQr: z.string().trim().min(3, 'Masukkan kode booking atau hasil scan QR.'),
});

export const courtUpdateSchema = z.object({
  venueId: z.string().min(1),
  courtId: z.string().optional(),
  nama: z.string().trim().min(2).max(60),
  permukaan: z.enum(['hard_court', 'clay', 'rumput_sintetis']),
  indoor: z.boolean(),
  lampu: z.boolean(),
  aktif: z.boolean().default(true),
  weekdayOffPeakPrice: z.number().int().min(10_000).max(5_000_000),
  weekdayPrimePrice: z.number().int().min(10_000).max(5_000_000),
  weekendPrimePrice: z.number().int().min(10_000).max(5_000_000),
  jamBuka: z.number().int().min(5).max(12).optional(),
  jamTutup: z.number().int().min(15).max(23).optional(),
});

export const venueProfileSchema = z.object({
  venueId: z.string().min(1),
  alamat: z.string().trim().min(5).max(200),
  lat: z.number().min(-11).max(6),
  lng: z.number().min(95).max(141),
  jamBuka: z.number().int().min(5).max(12),
  jamTutup: z.number().int().min(15).max(23),
  jamLampu: z.string().trim().max(40).optional().nullable(),
  parkirMobil: z.number().int().min(0).max(500),
  parkirMotor: z.number().int().min(0).max(1000),
  parkirCatatan: z.string().trim().max(200).optional().nullable(),
  aturan: z.string().trim().max(1000).optional().nullable(),
  kebijakanRefund: z.string().trim().max(300).optional().nullable(),
  batasRescheduleJam: z.number().int().min(0).max(168),
  facilitySlugs: z.array(z.string()).default([]),
});

async function assertOwnedVenue(ownerId: string, venueId: string) {
  const venue = await prisma.venue.findUnique({
    where: { id: venueId },
  });
  if (!venue) {
    throw new MitraError(404, 'Venue tidak ditemukan.');
  }
  if (venue.ownerId !== ownerId) {
    throw new MitraError(403, 'Kamu tidak memiliki akses ke venue ini.');
  }
  return venue;
}

export type ScheduleCellStatus = 'paid' | 'wait' | 'member' | 'blocked' | 'empty';

export interface MitraScheduleCell {
  hour: number;
  status: ScheduleCellStatus;
  bookingCode?: string;
  customerName?: string;
  sumber?: BookingSource;
  blockId?: string;
  blockReason?: string;
  price: number;
}

export async function getMitraDashboardData(
  ownerId: string,
  requestedVenueId?: string,
  requestedDate?: string,
) {
  await releaseExpiredSlotLocks(prisma, new Date());

  const ownedVenues = await prisma.venue.findMany({
    where: { ownerId },
    orderBy: { nama: 'asc' },
    select: {
      id: true,
      nama: true,
      slug: true,
      kecamatan: true,
      terverifikasi: true,
      status: true,
    },
  });

  if (ownedVenues.length === 0) {
    return { ownedVenues: [], activeVenue: null };
  }

  const selectedSummary =
    ownedVenues.find((v) => v.id === requestedVenueId || v.slug === requestedVenueId) ??
    ownedVenues[0]!;

  const todayStr = getWibTodayString();
  const selectedDate =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : todayStr;
  const dbDate = wibDateStringToDbDate(selectedDate);
  const isWeekend = isWibWeekend(selectedDate);

  const [venue, allFacilities] = await Promise.all([
    prisma.venue.findUnique({
      where: { id: selectedSummary.id },
      include: {
        photos: { orderBy: { urutan: 'asc' } },
        facilities: { include: { facility: true } },
        courts: {
          orderBy: { nama: 'asc' },
          include: {
            priceRules: true,
            bookingSlots: {
              where: { tanggal: dbDate },
              include: {
                booking: {
                  select: {
                    id: true,
                    kode: true,
                    pemesanNama: true,
                    pemesanNoWa: true,
                    status: true,
                    sumber: true,
                    rutinId: true,
                    checkedInAt: true,
                  },
                },
              },
            },
            slotBlocks: {
              where: { tanggal: dbDate },
            },
          },
        },
        bookings: {
          orderBy: [{ tanggal: 'desc' }, { createdAt: 'desc' }],
          take: 40,
          include: {
            court: { select: { nama: true } },
            slots: { orderBy: { jam: 'asc' } },
            payment: true,
          },
        },
        payouts: {
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    }),
    prisma.facility.findMany({ orderBy: { nama: 'asc' } }),
  ]);

  if (!venue) {
    return { ownedVenues, activeVenue: null };
  }

  const jamBuka = venue.jamBuka ?? 6;
  const jamTutup = venue.jamTutup ?? 22;
  const hours: number[] = [];
  for (let h = jamBuka; h < jamTutup; h++) {
    hours.push(h);
  }

  let totalBookableCells = 0;
  let occupiedCells = 0;

  const scheduleRows = venue.courts
    .filter((c) => c.aktif)
    .map((court) => {
      const cells: MitraScheduleCell[] = hours.map((hour) => {
        totalBookableCells += 1;
        const priceInfo = resolveSlotPrice(court.priceRules, isWeekend, hour);
        const defaultPrice = priceInfo?.harga ?? 0;

        const block = court.slotBlocks.find((b) => hour >= b.jamMulai && hour < b.jamSelesai);
        if (block) {
          occupiedCells += 1;
          return {
            hour,
            status: 'blocked',
            blockId: block.id,
            blockReason: block.alasan,
            price: defaultPrice,
          };
        }

        const slot = court.bookingSlots.find(
          (s) => s.jam === hour && s.booking.status !== BookingStatus.batal,
        );
        if (slot) {
          occupiedCells += 1;
          const b = slot.booking;
          let status: ScheduleCellStatus = 'paid';
          if (b.status === BookingStatus.dikunci || b.status === BookingStatus.menunggu_bayar) {
            status = 'wait';
          } else if (b.rutinId) {
            status = 'member';
          }

          return {
            hour,
            status,
            bookingCode: b.kode,
            customerName: b.pemesanNama,
            sumber: b.sumber,
            price: slot.harga,
          };
        }

        return {
          hour,
          status: 'empty',
          price: defaultPrice,
        };
      });

      return {
        courtId: court.id,
        courtName: court.nama,
        permukaan: court.permukaan,
        indoor: court.indoor,
        cells,
      };
    });

  // KPIs untuk selectedDate
  const dayBookings = venue.bookings.filter(
    (b) => dbDateToWibDateString(b.tanggal) === selectedDate && b.status !== BookingStatus.batal,
  );
  const bookingsCount = dayBookings.length;
  const occupancyPercent =
    totalBookableCells > 0 ? Math.round((occupiedCells / totalBookableCells) * 100) : 0;
  const revenueDay = dayBookings
    .filter((b) => b.status === BookingStatus.lunas || b.status === BookingStatus.selesai)
    .reduce((sum, b) => sum + b.total, 0);
  const waitingCount = dayBookings.filter(
    (b) => b.status === BookingStatus.menunggu_bayar || b.status === BookingStatus.dikunci,
  ).length;

  const checkins = dayBookings
    .filter((b) => b.status === BookingStatus.lunas || b.status === BookingStatus.selesai)
    .map((b) => ({
      id: b.id,
      kode: b.kode,
      pemesanNama: b.pemesanNama,
      pemesanNoWa: b.pemesanNoWa,
      courtName: b.court.nama,
      hours: b.slots.map((s) => s.jam),
      total: b.total,
      sumber: b.sumber,
      checkedInAt: b.checkedInAt ? b.checkedInAt.toISOString() : null,
    }))
    .sort((a, b) => (a.hours[0] ?? 99) - (b.hours[0] ?? 99));

  return {
    ownedVenues,
    selectedDate,
    todayStr,
    allFacilities,
    activeVenue: {
      id: venue.id,
      nama: venue.nama,
      slug: venue.slug,
      kecamatan: venue.kecamatan,
      alamat: venue.alamat,
      lat: venue.lat,
      lng: venue.lng,
      jamBuka: venue.jamBuka ?? 6,
      jamTutup: venue.jamTutup ?? 22,
      jamLampu: venue.jamLampu,
      parkirMobil: venue.parkirMobil,
      parkirMotor: venue.parkirMotor,
      parkirCatatan: venue.parkirCatatan,
      aturan: venue.aturan,
      kebijakanRefund: venue.kebijakanRefund,
      batasRescheduleJam: venue.batasRescheduleJam,
      komisiPersen: venue.komisiPersen,
      skemaBiaya: venue.skemaBiaya,
      terverifikasi: venue.terverifikasi,
      facilitySlugs: venue.facilities.map((f) => f.facility.slug),
      photos: venue.photos,
      courts: venue.courts.map((c) => {
        const weekdayOffPeak =
          c.priceRules.find((r) => r.hari === DayType.weekday && !r.isPrimeTime)?.hargaPerJam ??
          100_000;
        const weekdayPrime =
          c.priceRules.find((r) => r.hari === DayType.weekday && r.isPrimeTime)?.hargaPerJam ??
          140_000;
        const weekendPrime =
          c.priceRules.find((r) => r.hari === DayType.weekend)?.hargaPerJam ?? 150_000;
        return {
          id: c.id,
          nama: c.nama,
          permukaan: c.permukaan ?? 'hard_court',
          indoor: c.indoor,
          lampu: c.lampu,
          aktif: c.aktif,
          weekdayOffPeakPrice: weekdayOffPeak,
          weekdayPrimePrice: weekdayPrime,
          weekendPrimePrice: weekendPrime,
        };
      }),
      hours,
      scheduleRows,
      kpis: {
        bookingsCount,
        occupancyPercent,
        revenueDay,
        waitingCount,
      },
      checkins,
      recentBookings: venue.bookings.map((b) => ({
        id: b.id,
        kode: b.kode,
        tanggal: dbDateToWibDateString(b.tanggal),
        pemesanNama: b.pemesanNama,
        pemesanNoWa: b.pemesanNoWa,
        courtName: b.court.nama,
        hours: b.slots.map((s) => s.jam),
        total: b.total,
        status: b.status,
        sumber: b.sumber,
        checkedInAt: b.checkedInAt ? b.checkedInAt.toISOString() : null,
        paymentMethod: b.payment?.metode ?? 'tunai',
        paymentStatus: b.payment?.status ?? 'pending',
        gatewayRef: b.payment?.gatewayRef ?? '-',
      })),
      payouts: venue.payouts.map((p) => ({
        id: p.id,
        periode: p.periode,
        jumlah: p.jumlah,
        status: p.status,
        dicairkanPada: p.dicairkanPada ? p.dicairkanPada.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
      })),
    },
  };
}

/**
 * M-03: Membuat booking walk-in memakai jalur atomik & constraint unik `booking_slots` yang sama.
 */
export async function createWalkInBooking(ownerId: string, rawInput: unknown) {
  const input = walkInSchema.parse(rawInput);
  const venue = await assertOwnedVenue(ownerId, input.venueId);
  const uniqueHours = Array.from(new Set(input.hours)).sort((a, b) => a - b);
  const dbDate = wibDateStringToDbDate(input.tanggal);
  const isWeekend = isWibWeekend(input.tanggal);
  const now = new Date();
  const normalizedWa = normalizeWaNumber(input.pemesanNoWa);

  try {
    return await prisma.$transaction(async (tx) => {
      await releaseExpiredSlotLocks(tx, now);

      const court = await tx.court.findFirst({
        where: { id: input.courtId, venueId: venue.id, aktif: true },
        include: { priceRules: true },
      });

      if (!court) {
        throw new MitraError(404, 'Lapangan tidak ditemukan.');
      }

      const blocks = await tx.slotBlock.findMany({
        where: { courtId: court.id, tanggal: dbDate },
      });

      let total = 0;
      const slotRows: Array<{
        courtId: string;
        tanggal: Date;
        jam: number;
        harga: number;
        isPrimeTime: boolean;
      }> = [];

      for (const hour of uniqueHours) {
        const jamBuka = venue.jamBuka ?? 6;
        const jamTutup = venue.jamTutup ?? 22;
        if (hour < jamBuka || hour >= jamTutup) {
          throw new MitraError(400, `Jam ${formatJam(hour)} di luar jam operasional venue.`);
        }
        if (blocks.some((b) => hour >= b.jamMulai && hour < b.jamSelesai)) {
          throw new MitraError(409, `Jam ${formatJam(hour)} sedang diblokir.`);
        }
        const priceInfo = resolveSlotPrice(court.priceRules, isWeekend, hour);
        if (!priceInfo) {
          throw new MitraError(400, `Tarif jam ${formatJam(hour)} belum diatur.`);
        }
        total += priceInfo.harga;
        slotRows.push({
          courtId: court.id,
          tanggal: dbDate,
          jam: hour,
          harga: priceInfo.harga,
          isPrimeTime: priceInfo.isPrimeTime,
        });
      }

      const compactDate = input.tanggal.replace(/-/g, '').slice(2);
      const kode = `WI-${compactDate}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const booking = await tx.booking.create({
        data: {
          kode,
          pemesanNama: input.pemesanNama,
          pemesanNoWa: normalizedWa,
          venueId: venue.id,
          courtId: court.id,
          tanggal: dbDate,
          status: input.sudahBayar ? BookingStatus.lunas : BookingStatus.menunggu_bayar,
          total,
          dikunciSampai: input.sudahBayar ? null : new Date(now.getTime() + 15 * 60 * 1000),
          sumber: BookingSource.walk_in,
          rutinId: input.bookingRutin ? `RTN-${Date.now()}` : null,
          slots: { create: slotRows },
          payment: {
            create: {
              metode: input.metode as PaymentMethod,
              status: input.sudahBayar ? PaymentStatus.lunas : PaymentStatus.pending,
              jumlah: total,
              gatewayRef: `WALKIN-${kode}`,
              dibayarPada: input.sudahBayar ? now : null,
            },
          },
        },
      });

      return booking;
    });
  } catch (err) {
    if (err instanceof MitraError) throw err;
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new MitraError(409, 'Slot tersebut sudah terisi atau sedang dikunci pemain online.');
    }
    throw err;
  }
}

/**
 * M-04: Memblokir slot jam untuk perawatan atau acara internal.
 */
export async function createSlotBlock(ownerId: string, rawInput: unknown) {
  const input = slotBlockSchema.parse(rawInput);
  const venue = await assertOwnedVenue(ownerId, input.venueId);
  const dbDate = wibDateStringToDbDate(input.tanggal);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    await releaseExpiredSlotLocks(tx, now);

    const court = await tx.court.findFirst({
      where: { id: input.courtId, venueId: venue.id },
    });
    if (!court) {
      throw new MitraError(404, 'Lapangan tidak ditemukan.');
    }

    const conflictingSlot = await tx.bookingSlot.findFirst({
      where: {
        courtId: court.id,
        tanggal: dbDate,
        jam: { gte: input.jamMulai, lt: input.jamSelesai },
      },
      include: { booking: { select: { kode: true, status: true } } },
    });

    if (conflictingSlot && conflictingSlot.booking.status !== BookingStatus.batal) {
      throw new MitraError(
        409,
        `Jam ${formatJam(conflictingSlot.jam)} sudah ada booking (${conflictingSlot.booking.kode}).`,
      );
    }

    return tx.slotBlock.create({
      data: {
        courtId: court.id,
        tanggal: dbDate,
        jamMulai: input.jamMulai,
        jamSelesai: input.jamSelesai,
        alasan: input.alasan,
      },
    });
  });
}

export async function removeSlotBlock(ownerId: string, blockId: string) {
  const block = await prisma.slotBlock.findUnique({
    where: { id: blockId },
    include: { court: { include: { venue: true } } },
  });
  if (!block) {
    throw new MitraError(404, 'Blokir slot tidak ditemukan.');
  }
  if (block.court.venue.ownerId !== ownerId) {
    throw new MitraError(403, 'Tidak memiliki akses ke blokir ini.');
  }

  await prisma.slotBlock.delete({ where: { id: blockId } });
}

/**
 * M-05: Check-in pemain via kode booking atau JSON QR e-tiket.
 */
export async function checkInBooking(ownerId: string, rawInput: unknown) {
  const input = checkInSchema.parse(rawInput);
  const venue = await assertOwnedVenue(ownerId, input.venueId);

  let kode = input.codeOrQr;
  if (kode.startsWith('{')) {
    try {
      const parsed = JSON.parse(kode) as { kode?: string };
      if (parsed.kode) kode = parsed.kode;
    } catch {
      // Gunakan string asli bila bukan JSON valid
    }
  }

  const booking = await prisma.booking.findUnique({
    where: { kode: kode.trim() },
  });

  if (!booking || booking.venueId !== venue.id) {
    throw new MitraError(404, `Kode booking "${kode}" tidak ditemukan di ${venue.nama}.`);
  }

  if (booking.status === BookingStatus.batal) {
    throw new MitraError(400, 'Booking ini sudah dibatalkan.');
  }
  if (booking.status !== BookingStatus.lunas && booking.status !== BookingStatus.selesai) {
    throw new MitraError(400, 'Booking belum lunas sehingga belum bisa check-in.');
  }

  return prisma.booking.update({
    where: { id: booking.id },
    data: {
      checkedInAt: booking.checkedInAt ?? new Date(),
      status: BookingStatus.selesai,
    },
  });
}

/**
 * M-06: Membuat / memperbarui lapangan dan aturan harga off-peak / prime time.
 */
export async function saveCourtAndPricing(ownerId: string, rawInput: unknown) {
  const input = courtUpdateSchema.parse(rawInput);
  const venue = await assertOwnedVenue(ownerId, input.venueId);

  const jamBuka = input.jamBuka ?? venue.jamBuka ?? 6;
  const jamTutup = input.jamTutup ?? venue.jamTutup ?? 22;
  if (jamTutup <= jamBuka) {
    throw new MitraError(400, 'Jam tutup harus lebih besar dari jam buka.');
  }

  return prisma.$transaction(async (tx) => {
    if (input.jamBuka !== undefined || input.jamTutup !== undefined) {
      await tx.venue.update({
        where: { id: venue.id },
        data: { jamBuka, jamTutup },
      });
    }

    let courtId = input.courtId;
    if (courtId) {
      const existing = await tx.court.findFirst({
        where: { id: courtId, venueId: venue.id },
      });
      if (!existing) {
        throw new MitraError(404, 'Lapangan tidak ditemukan.');
      }
      await tx.court.update({
        where: { id: courtId },
        data: {
          nama: input.nama,
          permukaan: input.permukaan as CourtSurface,
          indoor: input.indoor,
          lampu: input.lampu,
          aktif: input.aktif,
        },
      });
    } else {
      const created = await tx.court.create({
        data: {
          venueId: venue.id,
          nama: input.nama,
          permukaan: input.permukaan as CourtSurface,
          indoor: input.indoor,
          lampu: input.lampu,
          aktif: input.aktif,
        },
      });
      courtId = created.id;
    }

    const primeStart = Math.min(16, jamTutup - 1);
    await tx.priceRule.deleteMany({ where: { courtId } });
    await tx.priceRule.createMany({
      data: [
        {
          courtId,
          hari: DayType.weekday,
          jamMulai: jamBuka,
          jamSelesai: primeStart,
          hargaPerJam: input.weekdayOffPeakPrice,
          isPrimeTime: false,
        },
        {
          courtId,
          hari: DayType.weekday,
          jamMulai: primeStart,
          jamSelesai: jamTutup,
          hargaPerJam: input.weekdayPrimePrice,
          isPrimeTime: true,
        },
        {
          courtId,
          hari: DayType.weekend,
          jamMulai: jamBuka,
          jamSelesai: jamTutup,
          hargaPerJam: input.weekendPrimePrice,
          isPrimeTime: true,
        },
      ],
    });

    return { courtId };
  });
}

/**
 * M-07: Memperbarui profil venue & fasilitas.
 */
export async function updateVenueProfile(ownerId: string, rawInput: unknown) {
  const input = venueProfileSchema.parse(rawInput);
  const venue = await assertOwnedVenue(ownerId, input.venueId);

  if (input.jamTutup <= input.jamBuka) {
    throw new MitraError(400, 'Jam tutup harus setelah jam buka.');
  }

  return prisma.$transaction(async (tx) => {
    await tx.venue.update({
      where: { id: venue.id },
      data: {
        alamat: input.alamat,
        lat: input.lat,
        lng: input.lng,
        jamBuka: input.jamBuka,
        jamTutup: input.jamTutup,
        jamLampu: input.jamLampu || null,
        parkirMobil: input.parkirMobil,
        parkirMotor: input.parkirMotor,
        parkirCatatan: input.parkirCatatan || null,
        aturan: input.aturan || null,
        kebijakanRefund: input.kebijakanRefund || null,
        batasRescheduleJam: input.batasRescheduleJam,
      },
    });

    const facilities = await tx.facility.findMany({
      where: { slug: { in: input.facilitySlugs } },
      select: { id: true },
    });

    await tx.venueFacility.deleteMany({ where: { venueId: venue.id } });
    if (facilities.length > 0) {
      await tx.venueFacility.createMany({
        data: facilities.map((f) => ({ venueId: venue.id, facilityId: f.id })),
      });
    }
  });
}

export async function addVenuePhotoRecord(
  ownerId: string,
  venueId: string,
  data: { url: string; alt: string; kategori: PhotoCategory },
) {
  const venue = await assertOwnedVenue(ownerId, venueId);
  const maxOrder = await prisma.venuePhoto.aggregate({
    where: { venueId: venue.id },
    _max: { urutan: true },
  });
  return prisma.venuePhoto.create({
    data: {
      venueId: venue.id,
      url: data.url,
      alt: data.alt,
      kategori: data.kategori,
      urutan: (maxOrder._max.urutan ?? 0) + 1,
    },
  });
}

export async function deleteVenuePhotoRecord(ownerId: string, photoId: string) {
  const photo = await prisma.venuePhoto.findUnique({
    where: { id: photoId },
    include: { venue: true },
  });
  if (!photo) throw new MitraError(404, 'Foto tidak ditemukan.');
  if (photo.venue.ownerId !== ownerId) {
    throw new MitraError(403, 'Tidak memiliki akses ke foto ini.');
  }
  await prisma.venuePhoto.delete({ where: { id: photoId } });
}

/**
 * M-08: Mengajukan pencairan dana transaksi online venue.
 */
export async function requestVenuePayout(ownerId: string, venueId: string) {
  const venue = await assertOwnedVenue(ownerId, venueId);

  const onlinePaid = await prisma.booking.aggregate({
    where: {
      venueId: venue.id,
      sumber: BookingSource.online,
      status: { in: [BookingStatus.lunas, BookingStatus.selesai] },
    },
    _sum: { total: true },
  });

  const existingPayouts = await prisma.payout.aggregate({
    where: { venueId: venue.id },
    _sum: { jumlah: true },
  });

  const gross = onlinePaid._sum.total ?? 0;
  const netFactor = (100 - venue.komisiPersen) / 100;
  const totalNet = Math.round(gross * netFactor);
  const alreadyRequested = existingPayouts._sum.jumlah ?? 0;
  const availableAmount = Math.max(0, totalNet - alreadyRequested);

  if (availableAmount <= 0) {
    throw new MitraError(400, 'Belum ada saldo transaksi online baru yang bisa dicairkan.');
  }

  return prisma.payout.create({
    data: {
      venueId: venue.id,
      periode: `Pencairan ${getWibTodayString()}`,
      jumlah: availableAmount,
      status: 'menunggu',
    },
  });
}
