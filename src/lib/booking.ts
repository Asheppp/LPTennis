import {
  BookingStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  type PrismaClient,
} from '@prisma/client';
import { z } from 'zod';
import { formatJam } from './format';
import { getNotifier } from './notifications';
import { getPaymentProvider } from './payment';
import { resolveSlotPrice } from './pricing';
import { prisma } from './prisma';
import {
  addDaysToWibDateString,
  dbDateToWibDateString,
  formatWibDateLabel,
  getWibCurrentHour,
  getWibTodayString,
  isWibWeekend,
  wibDateStringToDbDate,
} from './timezone';

export const SLOT_LOCK_MINUTES = 15;

export class BookingError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'BookingError';
  }
}

export const createBookingSchema = z.object({
  venueSlug: z.string().min(1),
  courtId: z.string().min(1),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.'),
  hours: z
    .array(z.number().int().min(0).max(23))
    .min(1, 'Pilih minimal 1 jam main.')
    .max(8, 'Maksimal 8 jam dalam satu transaksi.'),
  addons: z
    .array(
      z.object({
        addonId: z.string().min(1),
        qty: z.number().int().min(1).max(20),
      }),
    )
    .default([]),
  pemesanNama: z
    .string()
    .trim()
    .min(2, 'Nama pemesan minimal 2 karakter.')
    .max(80, 'Nama pemesan maksimal 80 karakter.'),
  pemesanNoWa: z
    .string()
    .trim()
    .regex(/^[0-9+\s-]{9,18}$/, 'Nomor WhatsApp tidak valid.'),
  pemesanEmail: z.string().trim().email('Format email tidak valid.').optional().or(z.literal('')),
  metode: z.enum(['qris', 'ewallet', 'va']),
  userId: z.string().optional(),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export function normalizeWaNumber(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

function generateBookingCode(dateStr: string): string {
  const compact = dateStr.replace(/-/g, '').slice(2); // YYMMDD
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `LP-${compact}-${rand}`;
}

type DbLike = Prisma.TransactionClient | PrismaClient;

/**
 * Melepas semua slot yang kunci 15 menitnya sudah kedaluwarsa.
 * Dipanggil oleh job terjadwal maupun sebelum cek/pembuatan booking baru.
 */
export async function releaseExpiredSlotLocks(
  db: DbLike = prisma,
  now: Date = new Date(),
): Promise<number> {
  const expiredBookings = await db.booking.findMany({
    where: {
      status: { in: [BookingStatus.dikunci, BookingStatus.menunggu_bayar] },
      dikunciSampai: { lte: now },
    },
    select: { id: true },
  });

  if (expiredBookings.length === 0) {
    return 0;
  }

  const expiredIds = expiredBookings.map((b) => b.id);

  await db.bookingSlot.deleteMany({
    where: { bookingId: { in: expiredIds } },
  });

  await db.payment.updateMany({
    where: {
      bookingId: { in: expiredIds },
      status: PaymentStatus.pending,
    },
    data: { status: PaymentStatus.kedaluwarsa },
  });

  await db.booking.updateMany({
    where: { id: { in: expiredIds } },
    data: {
      status: BookingStatus.batal,
      dikunciSampai: null,
    },
  });

  return expiredIds.length;
}

/**
 * Membatalkan booking yang masih menunggu pembayaran dan melepas slotnya segera.
 */
export async function cancelPendingBooking(kode: string): Promise<boolean> {
  const booking = await prisma.booking.findUnique({
    where: { kode },
    include: { venue: true },
  });

  if (!booking) {
    throw new BookingError(404, 'Booking tidak ditemukan.');
  }

  if (booking.status !== BookingStatus.dikunci && booking.status !== BookingStatus.menunggu_bayar) {
    return false;
  }

  await prisma.$transaction(async (tx) => {
    await tx.bookingSlot.deleteMany({ where: { bookingId: booking.id } });
    await tx.payment.updateMany({
      where: { bookingId: booking.id, status: PaymentStatus.pending },
      data: { status: PaymentStatus.gagal },
    });
    await tx.booking.update({
      where: { id: booking.id },
      data: { status: BookingStatus.batal, dikunciSampai: null },
    });
  });

  await getNotifier().sendBookingCancellation({
    bookingCode: booking.kode,
    customerName: booking.pemesanNama,
    customerWa: booking.pemesanNoWa,
    customerEmail: booking.pemesanEmail,
    venueName: booking.venue.nama,
    reason: 'Dibatalkan oleh pemesan',
  });

  return true;
}

/**
 * Membuat booking secara atomik dalam satu transaksi database,
 * menghitung harga sepenuhnya di server, dan mengunci slot selama 15 menit.
 */
export async function createAtomicBooking(rawInput: CreateBookingInput) {
  const input = createBookingSchema.parse(rawInput);
  const uniqueHours = Array.from(new Set(input.hours)).sort((a, b) => a - b);

  const now = new Date();
  const todayStr = getWibTodayString(now);
  const maxDateStr = addDaysToWibDateString(todayStr, 6);
  const currentWibHour = getWibCurrentHour(now);

  if (input.tanggal < todayStr || input.tanggal > maxDateStr) {
    throw new BookingError(400, 'Tanggal booking harus dalam 7 hari ke depan (WIB).');
  }

  const dbDate = wibDateStringToDbDate(input.tanggal);
  const isWeekend = isWibWeekend(input.tanggal);
  const expiresAt = new Date(now.getTime() + SLOT_LOCK_MINUTES * 60 * 1000);
  const normalizedWa = normalizeWaNumber(input.pemesanNoWa);
  const cleanEmail = input.pemesanEmail ? input.pemesanEmail : null;

  let createdBooking: {
    id: string;
    kode: string;
    total: number;
    dikunciSampai: Date;
  };

  try {
    createdBooking = await prisma.$transaction(async (tx) => {
      await releaseExpiredSlotLocks(tx, now);

      const venue = await tx.venue.findUnique({
        where: { slug: input.venueSlug },
        include: {
          addons: { where: { aktif: true } },
        },
      });

      if (!venue || venue.status !== 'mitra' || !venue.terverifikasi || !venue.bisaBooking) {
        throw new BookingError(
          400,
          'Venue ini belum bergabung dengan LP Tennis, jadi belum bisa dibooking online.',
        );
      }

      if (venue.jamBuka === null || venue.jamTutup === null) {
        throw new BookingError(400, 'Jam operasional venue belum tersedia.');
      }

      const jamBuka = venue.jamBuka;
      const jamTutup = venue.jamTutup;

      const court = await tx.court.findFirst({
        where: { id: input.courtId, venueId: venue.id, aktif: true },
        include: { priceRules: true },
      });

      if (!court) {
        throw new BookingError(404, 'Lapangan tidak ditemukan di venue ini.');
      }

      const slotBlocks = await tx.slotBlock.findMany({
        where: { courtId: court.id, tanggal: dbDate },
      });

      const slotRows: Array<{
        courtId: string;
        tanggal: Date;
        jam: number;
        harga: number;
        isPrimeTime: boolean;
      }> = [];

      let courtSubtotal = 0;

      for (const hour of uniqueHours) {
        if (hour < jamBuka || hour >= jamTutup) {
          throw new BookingError(400, `Jam ${formatJam(hour)} di luar jam operasional venue.`);
        }
        if (input.tanggal === todayStr && hour <= currentWibHour) {
          throw new BookingError(400, `Jam ${formatJam(hour)} sudah lewat.`);
        }

        const isBlocked = slotBlocks.some((b) => hour >= b.jamMulai && hour < b.jamSelesai);
        if (isBlocked) {
          throw new BookingError(
            409,
            `Jam ${formatJam(hour)} sedang diblokir untuk perawatan atau acara venue.`,
          );
        }

        const priceInfo = resolveSlotPrice(court.priceRules, isWeekend, hour);
        if (!priceInfo) {
          throw new BookingError(400, `Tarif untuk jam ${formatJam(hour)} belum tersedia.`);
        }

        courtSubtotal += priceInfo.harga;
        slotRows.push({
          courtId: court.id,
          tanggal: dbDate,
          jam: hour,
          harga: priceInfo.harga,
          isPrimeTime: priceInfo.isPrimeTime,
        });
      }

      const addonRows: Array<{ addonId: string; qty: number; hargaSatuan: number }> = [];
      let addonsSubtotal = 0;

      for (const reqAddon of input.addons) {
        const dbAddon = venue.addons.find((a) => a.id === reqAddon.addonId);
        if (!dbAddon) {
          throw new BookingError(400, 'Tambahan (add-on) tidak ditemukan di venue ini.');
        }
        addonsSubtotal += dbAddon.harga * reqAddon.qty;
        addonRows.push({
          addonId: dbAddon.id,
          qty: reqAddon.qty,
          hargaSatuan: dbAddon.harga,
        });
      }

      const serverTotal = courtSubtotal + addonsSubtotal;
      const kode = generateBookingCode(input.tanggal);

      const booking = await tx.booking.create({
        data: {
          kode,
          userId: input.userId ?? null,
          pemesanNama: input.pemesanNama,
          pemesanNoWa: normalizedWa,
          pemesanEmail: cleanEmail,
          venueId: venue.id,
          courtId: court.id,
          tanggal: dbDate,
          status: BookingStatus.menunggu_bayar,
          total: serverTotal,
          dikunciSampai: expiresAt,
          sumber: 'online',
          slots: {
            create: slotRows,
          },
          ...(addonRows.length > 0
            ? {
                addons: {
                  create: addonRows,
                },
              }
            : {}),
        },
      });

      return {
        id: booking.id,
        kode: booking.kode,
        total: booking.total,
        dikunciSampai: expiresAt,
      };
    });
  } catch (err) {
    if (err instanceof BookingError) {
      throw err;
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new BookingError(
        409,
        'Salah satu jam yang kamu pilih baru saja dipesan orang lain. Silakan pilih jam lain.',
      );
    }
    throw err;
  }

  // Buat tagihan di PaymentProvider (di luar transaksi agar tidak menahan lock DB saat HTTP call)
  const provider = getPaymentProvider();
  try {
    const charge = await provider.createCharge({
      bookingId: createdBooking.id,
      bookingCode: createdBooking.kode,
      amount: createdBooking.total,
      method: input.metode,
      customerName: input.pemesanNama,
      customerWa: normalizedWa,
      customerEmail: cleanEmail,
      expiresAt: createdBooking.dikunciSampai,
    });

    await prisma.payment.create({
      data: {
        bookingId: createdBooking.id,
        metode: input.metode as PaymentMethod,
        status: PaymentStatus.pending,
        jumlah: createdBooking.total,
        gatewayRef: charge.gatewayRef,
      },
    });

    return {
      bookingId: createdBooking.id,
      kode: createdBooking.kode,
      total: createdBooking.total,
      dikunciSampai: createdBooking.dikunciSampai.toISOString(),
      paymentUrl: charge.paymentUrl,
      gatewayRef: charge.gatewayRef,
      instructions: charge.instructions,
    };
  } catch (chargeError) {
    // Kompensasi: lepas slot jika pembuatan tagihan gagal
    await prisma.$transaction(async (tx) => {
      await tx.bookingSlot.deleteMany({ where: { bookingId: createdBooking.id } });
      await tx.booking.update({
        where: { id: createdBooking.id },
        data: { status: BookingStatus.batal, dikunciSampai: null },
      });
    });
    throw chargeError;
  }
}

/**
 * Memproses callback webhook pembayaran dan mengirim e-tiket via Notifier saat lunas.
 */
export async function processPaymentWebhook(input: {
  bookingCode: string;
  gatewayRef: string;
  status: 'PAID' | 'EXPIRED' | 'FAILED';
  paidAt?: Date;
}) {
  const now = new Date();

  const outcome = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { kode: input.bookingCode },
      include: {
        payment: true,
        venue: true,
        court: true,
        slots: { orderBy: { jam: 'asc' } },
      },
    });

    if (!booking) {
      throw new BookingError(404, 'Booking tidak ditemukan.');
    }

    if (booking.status === BookingStatus.lunas) {
      return { alreadyPaid: true as const, booking };
    }

    if (input.status === 'PAID') {
      if (
        booking.status === BookingStatus.batal ||
        (booking.dikunciSampai && booking.dikunciSampai <= now)
      ) {
        await releaseExpiredSlotLocks(tx, now);
        throw new BookingError(
          409,
          'Batas waktu kunci slot 15 menit sudah habis. Pembayaran tidak dapat diproses.',
        );
      }

      const paidAt = input.paidAt ?? now;

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.lunas,
          dikunciSampai: null,
        },
      });

      if (booking.payment) {
        await tx.payment.update({
          where: { id: booking.payment.id },
          data: {
            status: PaymentStatus.lunas,
            gatewayRef: input.gatewayRef || booking.payment.gatewayRef,
            dibayarPada: paidAt,
          },
        });
      }

      return { alreadyPaid: false as const, paid: true as const, booking };
    }

    // EXPIRED atau FAILED: lepas slot segera
    await tx.bookingSlot.deleteMany({ where: { bookingId: booking.id } });
    if (booking.payment) {
      await tx.payment.update({
        where: { id: booking.payment.id },
        data: {
          status: input.status === 'EXPIRED' ? PaymentStatus.kedaluwarsa : PaymentStatus.gagal,
        },
      });
    }
    await tx.booking.update({
      where: { id: booking.id },
      data: { status: BookingStatus.batal, dikunciSampai: null },
    });

    return { alreadyPaid: false as const, paid: false as const, booking };
  });

  if (!outcome.alreadyPaid && outcome.paid) {
    const b = outcome.booking;
    const dateStr = dbDateToWibDateString(b.tanggal);
    const dateLabel = formatWibDateLabel(dateStr).fullLabel;
    const hoursLabel = b.slots.map((s) => formatJam(s.jam)).join(', ');
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

    await getNotifier().sendBookingConfirmation({
      bookingCode: b.kode,
      customerName: b.pemesanNama,
      customerWa: b.pemesanNoWa,
      customerEmail: b.pemesanEmail,
      venueName: b.venue.nama,
      courtName: b.court.nama,
      dateLabel,
      hoursLabel,
      totalAmount: b.total,
      ticketUrl: `${appUrl}/tiket/${b.kode}`,
    });
  }

  return outcome;
}

/**
 * Mengambil detail booking berdasarkan kode, sekaligus melepas kunci jika sudah kedaluwarsa.
 */
export async function getBookingDetailByCode(kode: string) {
  await releaseExpiredSlotLocks(prisma, new Date());

  return prisma.booking.findUnique({
    where: { kode },
    include: {
      venue: true,
      court: true,
      slots: { orderBy: { jam: 'asc' } },
      addons: { include: { addon: true } },
      payment: true,
    },
  });
}
