/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck -- kode lama berbasis Prisma, diganti store di bagian 4 (mitra) dan 5 (admin).
import {
  BookingStatus,
  PaymentStatus,
  PayoutStatus,
  VenueFeeModel,
  VenueStatus,
} from '@prisma/client';
import { z } from 'zod';
import { normalizeWaNumber, releaseExpiredSlotLocks } from './booking';
import { MitraError } from './mitra';
import { getNotifier } from './notifications';
import { prisma } from './prisma';
import { dbDateToWibDateString } from './timezone';

export const createAdminVenueSchema = z.object({
  nama: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Slug hanya boleh huruf kecil, angka, dan tanda hubung.'),
  kecamatan: z.string().trim().min(2).max(50),
  alamat: z.string().trim().min(5).max(200),
  lat: z.number().min(-11).max(6).default(-7.0051),
  lng: z.number().min(95).max(141).default(110.4381),
  kontakResmi: z.string().trim().max(25).optional().nullable(),
  status: z.enum(['mitra', 'info_saja', 'instansi']).default('mitra'),
  terverifikasi: z.boolean().default(false),
  ownerId: z.string().optional().nullable(),
});

export const updateAdminVenueSchema = z.object({
  venueId: z.string().min(1),
  status: z.enum(['mitra', 'info_saja', 'instansi']).optional(),
  terverifikasi: z.boolean().optional(),
  kontakResmi: z.string().trim().max(25).optional().nullable(),
  skemaBiaya: z.enum(['komisi', 'langganan', 'gratis_awal']).optional(),
  komisiPersen: z.number().int().min(0).max(50).optional(),
  biayaLanggananBulanan: z.number().int().min(0).max(50_000_000).optional(),
  ownerId: z.string().optional().nullable(),
});

export const featuredHeroSchema = z.object({
  orderedVenueIds: z
    .array(z.string().min(1))
    .min(4, 'Pilih minimal 4 venue unggulan untuk hero beranda.')
    .max(6, 'Maksimal 6 venue unggulan untuk hero beranda.'),
});

export const refundBookingSchema = z.object({
  bookingId: z.string().min(1),
  alasan: z.string().trim().min(3, 'Alasan refund wajib diisi.').max(200),
});

export const updatePayoutStatusSchema = z.object({
  payoutId: z.string().min(1),
  status: z.enum(['menunggu', 'diproses', 'dicairkan']),
});

export async function getAdminDashboardData() {
  await releaseExpiredSlotLocks(prisma, new Date());

  const [venues, mitraUsers, bookings, payouts] = await Promise.all([
    prisma.venue.findMany({
      orderBy: [{ status: 'asc' }, { nama: 'asc' }],
      include: {
        owner: { select: { id: true, nama: true, email: true } },
        photos: {
          where: { kategori: 'lapangan' },
          orderBy: { urutan: 'asc' },
          take: 1,
        },
        _count: { select: { courts: true, bookings: true } },
      },
    }),
    prisma.user.findMany({
      where: { peran: 'mitra' },
      orderBy: { nama: 'asc' },
      select: { id: true, nama: true, email: true },
    }),
    prisma.booking.findMany({
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        venue: { select: { nama: true, slug: true } },
        court: { select: { nama: true } },
        slots: { orderBy: { jam: 'asc' } },
        payment: true,
      },
    }),
    prisma.payout.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: {
        venue: { select: { nama: true, kecamatan: true } },
      },
    }),
  ]);

  return {
    venues: venues.map((v) => ({
      id: v.id,
      nama: v.nama,
      slug: v.slug,
      kecamatan: v.kecamatan,
      alamat: v.alamat,
      kontakResmi: v.kontakResmi,
      status: v.status,
      terverifikasi: v.terverifikasi,
      unggulan: v.unggulan,
      urutanUnggulan: v.urutanUnggulan,
      skemaBiaya: v.skemaBiaya,
      komisiPersen: v.komisiPersen,
      biayaLanggananBulanan: v.biayaLanggananBulanan,
      ownerId: v.ownerId,
      ownerName: v.owner?.nama ?? null,
      ownerEmail: v.owner?.email ?? null,
      hasLapanganPhoto: v.photos.length > 0,
      heroPhotoUrl: v.photos[0]?.url ?? null,
      courtsCount: v._count.courts,
      bookingsCount: v._count.bookings,
    })),
    mitraUsers,
    bookings: bookings.map((b) => ({
      id: b.id,
      kode: b.kode,
      venueName: b.venue.nama,
      courtName: b.court.nama,
      tanggal: dbDateToWibDateString(b.tanggal),
      hours: b.slots.map((s) => s.jam),
      pemesanNama: b.pemesanNama,
      pemesanNoWa: b.pemesanNoWa,
      total: b.total,
      status: b.status,
      sumber: b.sumber,
      paymentMethod: b.payment?.metode ?? 'tunai',
      paymentStatus: b.payment?.status ?? 'pending',
      gatewayRef: b.payment?.gatewayRef ?? '-',
    })),
    payouts: payouts.map((p) => ({
      id: p.id,
      venueName: p.venue.nama,
      kecamatan: p.venue.kecamatan,
      periode: p.periode,
      jumlah: p.jumlah,
      status: p.status,
      dicairkanPada: p.dicairkanPada ? p.dicairkanPada.toISOString() : null,
    })),
  };
}

export async function createVenueByAdmin(rawInput: unknown) {
  const input = createAdminVenueSchema.parse(rawInput);

  const existing = await prisma.venue.findUnique({ where: { slug: input.slug } });
  if (existing) {
    throw new MitraError(409, `Slug "${input.slug}" sudah dipakai.`);
  }

  return prisma.venue.create({
    data: {
      nama: input.nama,
      slug: input.slug,
      kecamatan: input.kecamatan,
      alamat: input.alamat,
      lat: input.lat,
      lng: input.lng,
      jamBuka: 6,
      jamTutup: 22,
      kontakResmi: input.kontakResmi ? normalizeWaNumber(input.kontakResmi) : null,
      status: input.status as VenueStatus,
      terverifikasi: input.terverifikasi,
      ownerId: input.ownerId || null,
    },
  });
}

export async function updateVenueByAdmin(rawInput: unknown) {
  const input = updateAdminVenueSchema.parse(rawInput);
  const existing = await prisma.venue.findUnique({ where: { id: input.venueId } });
  if (!existing) {
    throw new MitraError(404, 'Venue tidak ditemukan.');
  }

  const nextStatus = (input.status ?? existing.status) as VenueStatus;
  const nextVerified = input.terverifikasi ?? existing.terverifikasi;
  const nextBisaBooking = nextStatus === VenueStatus.mitra && nextVerified;
  const nextUnggulan = nextBisaBooking ? existing.unggulan : false;

  return prisma.venue.update({
    where: { id: existing.id },
    data: {
      status: nextStatus,
      terverifikasi: nextVerified,
      bisaBooking: nextBisaBooking,
      unggulan: nextUnggulan,
      urutanUnggulan: nextUnggulan ? existing.urutanUnggulan : null,
      ...(input.kontakResmi !== undefined
        ? {
            kontakResmi: input.kontakResmi ? normalizeWaNumber(input.kontakResmi) : null,
          }
        : {}),
      ...(input.skemaBiaya !== undefined ? { skemaBiaya: input.skemaBiaya as VenueFeeModel } : {}),
      ...(input.komisiPersen !== undefined ? { komisiPersen: input.komisiPersen } : {}),
      ...(input.biayaLanggananBulanan !== undefined
        ? { biayaLanggananBulanan: input.biayaLanggananBulanan }
        : {}),
      ...(input.ownerId !== undefined ? { ownerId: input.ownerId || null } : {}),
    },
  });
}

/**
 * A-05: Menetapkan 4 sampai 6 venue unggulan beserta urutannya untuk hero beranda.
 */
export async function updateFeaturedHeroVenues(rawInput: unknown) {
  const input = featuredHeroSchema.parse(rawInput);
  const uniqueIds = Array.from(new Set(input.orderedVenueIds));
  if (uniqueIds.length !== input.orderedVenueIds.length) {
    throw new MitraError(400, 'Daftar venue unggulan tidak boleh duplikat.');
  }

  const candidates = await prisma.venue.findMany({
    where: { id: { in: uniqueIds } },
    include: {
      photos: { where: { kategori: 'lapangan' }, take: 1 },
    },
  });

  if (candidates.length !== uniqueIds.length) {
    throw new MitraError(404, 'Sebagian venue yang dipilih tidak ditemukan.');
  }

  for (const v of candidates) {
    if (v.status !== VenueStatus.mitra || !v.terverifikasi) {
      throw new MitraError(
        400,
        `${v.nama} harus berstatus mitra dan terverifikasi untuk tampil di hero.`,
      );
    }
    if (v.photos.length === 0) {
      throw new MitraError(
        400,
        `${v.nama} wajib memiliki minimal 1 foto kategori lapangan untuk tampil di hero.`,
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.venue.updateMany({
      data: { unggulan: false, urutanUnggulan: null },
    });

    for (let idx = 0; idx < uniqueIds.length; idx++) {
      await tx.venue.update({
        where: { id: uniqueIds[idx]! },
        data: {
          unggulan: true,
          urutanUnggulan: idx + 1,
        },
      });
    }
  });
}

/**
 * A-03: Memproses refund transaksi lunas dan melepas slotnya kembali.
 */
export async function refundBookingByAdmin(rawInput: unknown) {
  const input = refundBookingSchema.parse(rawInput);

  const refunded = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: input.bookingId },
      include: { payment: true, venue: true },
    });

    if (!booking) {
      throw new MitraError(404, 'Booking tidak ditemukan.');
    }
    if (booking.status === BookingStatus.batal) {
      throw new MitraError(400, 'Booking sudah dibatalkan sebelumnya.');
    }

    await tx.bookingSlot.deleteMany({ where: { bookingId: booking.id } });

    if (booking.payment) {
      await tx.payment.update({
        where: { id: booking.payment.id },
        data: { status: PaymentStatus.refund },
      });
    }

    await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: BookingStatus.batal,
        dikunciSampai: null,
      },
    });

    return booking;
  });

  await getNotifier().sendBookingCancellation({
    bookingCode: refunded.kode,
    customerName: refunded.pemesanNama,
    customerWa: refunded.pemesanNoWa,
    customerEmail: refunded.pemesanEmail,
    venueName: refunded.venue.nama,
    reason: `Refund Admin: ${input.alasan}`,
  });

  return refunded;
}

export async function updatePayoutStatusByAdmin(rawInput: unknown) {
  const input = updatePayoutStatusSchema.parse(rawInput);
  return prisma.payout.update({
    where: { id: input.payoutId },
    data: {
      status: input.status as PayoutStatus,
      dicairkanPada: input.status === 'dicairkan' ? new Date() : null,
    },
  });
}
