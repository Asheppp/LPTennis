/**
 * Alur booking mode prototipe (PRD F-07 s/d F-13), sepenuhnya di browser:
 * kunci slot 15 menit → bayar (simulasi) → e-tiket, plus reschedule dan pembatalan
 * dengan batas 24 jam. Tidak ada uang yang ditagih.
 */
import { formatJam } from '@/lib/format';
import { resolveSlotPrice } from '@/lib/pricing';
import { DemoError } from './errors';
import {
  addDaysToWibDateString,
  getWibCurrentHour,
  getWibTodayString,
  isWibWeekend,
} from '@/lib/timezone';
import {
  findBooking,
  findVenue,
  getAllBookings,
  getEffectiveStatus,
  getSlotOccupancy,
  isVenueBookable,
} from './db';
import { bookingCodeFromSeed } from './hash';
import { getDemoState, updateDemoState } from './state';
import type {
  BookingAddonRecord,
  BookingRecord,
  BookingSlotRecord,
  BookingStatus,
  DemoState,
  PaymentMethod,
  VenueRecord,
} from './types';

export const SLOT_LOCK_MINUTES = 15;
export const MAX_HOURS_PER_BOOKING = 8;
export const BOOKING_WINDOW_DAYS = 7;

export class BookingError extends DemoError {
  constructor(message: string) {
    super(message);
    this.name = 'BookingError';
  }
}

export type OnlinePaymentMethod = Exclude<PaymentMethod, 'tunai'>;

export interface CreateBookingInput {
  venueSlug: string;
  courtId: string;
  tanggal: string;
  hours: number[];
  addons?: Array<{ addonId: string; qty: number }>;
  pemesanNama: string;
  pemesanNoWa: string;
  pemesanEmail?: string | null;
  metode: OnlinePaymentMethod;
  userId?: string | null;
}

const WA_PATTERN = /^(\+62|62|0)8\d{7,12}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidWaNumber(raw: string): boolean {
  return WA_PATTERN.test(raw.replace(/[\s-]/g, ''));
}

/** Waktu mulai main (WIB) sebuah booking. */
export function getBookingStart(booking: Pick<BookingRecord, 'tanggal' | 'slots'>): Date {
  const firstHour = Math.min(...booking.slots.map((s) => s.jam));
  return new Date(`${booking.tanggal}T${String(firstHour).padStart(2, '0')}:00:00+07:00`);
}

/** Sisa jam sebelum main; negatif kalau sudah lewat. */
export function hoursUntilBooking(booking: Pick<BookingRecord, 'tanggal' | 'slots'>, now: Date) {
  return (getBookingStart(booking).getTime() - now.getTime()) / 3_600_000;
}

export interface BookingPolicy {
  canPay: boolean;
  canCancelPending: boolean;
  canReschedule: boolean;
  canCancelPaid: boolean;
  /** Pembatalan sekarang mendapat refund penuh (≥ batas jam sebelum main). */
  refundEligible: boolean;
  limitHours: number;
  reason: string | null;
}

/** Apa yang boleh dilakukan pemain terhadap booking ini sekarang (aturan 24 jam, PRD F-13). */
export function getBookingPolicy(
  booking: BookingRecord,
  venue: VenueRecord | null,
  now: Date,
): BookingPolicy {
  const status = getEffectiveStatus(booking, now);
  const limitHours = venue?.batasRescheduleJam ?? 24;
  const hoursLeft = hoursUntilBooking(booking, now);
  const pending = status === 'menunggu_bayar' || status === 'dikunci';
  const paid = status === 'lunas';
  const notStarted = hoursLeft > 0;
  const beforeLimit = hoursLeft >= limitHours;

  let reason: string | null = null;
  if (paid && booking.checkedInAt) reason = 'Booking sudah check-in di venue.';
  else if (paid && !notStarted) reason = 'Jadwal main sudah lewat.';
  else if (paid && !beforeLimit)
    reason = `Reschedule hanya bisa paling lambat ${limitHours} jam sebelum jadwal main.`;

  const paidActive = paid && notStarted && !booking.checkedInAt;
  return {
    canPay: pending,
    canCancelPending: pending,
    canReschedule: paidActive && beforeLimit && booking.sumber === 'online',
    canCancelPaid: paidActive && booking.sumber === 'online',
    refundEligible: paidActive && beforeLimit,
    limitHours,
    reason,
  };
}

function requireBookableVenue(state: DemoState, slug: string): VenueRecord {
  const venue = findVenue(state, slug);
  if (!venue || !isVenueBookable(venue)) {
    throw new BookingError(
      'Venue ini belum bergabung dengan LP Tennis, jadi belum bisa dibooking online.',
    );
  }
  return venue;
}

/**
 * Cek dan hitung harga slot. `ignoreKode` dipakai saat reschedule supaya slot milik booking itu
 * sendiri tidak dianggap terisi.
 */
export function priceSlots(
  state: DemoState,
  venue: VenueRecord,
  courtId: string,
  tanggal: string,
  rawHours: number[],
  now: Date,
  ignoreKode?: string,
): BookingSlotRecord[] {
  const court = venue.courts.find((c) => c.id === courtId && c.aktif);
  if (!court) throw new BookingError('Lapangan tidak ditemukan di venue ini.');

  const hours = Array.from(new Set(rawHours)).sort((a, b) => a - b);
  if (hours.length === 0) throw new BookingError('Pilih minimal 1 jam main.');
  if (hours.length > MAX_HOURS_PER_BOOKING) {
    throw new BookingError(`Maksimal ${MAX_HOURS_PER_BOOKING} jam dalam satu transaksi.`);
  }

  const todayStr = getWibTodayString(now);
  const maxDate = addDaysToWibDateString(todayStr, BOOKING_WINDOW_DAYS - 1);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || tanggal < todayStr || tanggal > maxDate) {
    throw new BookingError('Tanggal booking harus dalam 7 hari ke depan (WIB).');
  }

  const currentHour = getWibCurrentHour(now);
  const occupancy = getSlotOccupancy(state, venue, tanggal, now).get(court.id);
  const isWeekend = isWibWeekend(tanggal);

  return hours.map((jam) => {
    if (jam < venue.jamBuka! || jam >= venue.jamTutup!) {
      throw new BookingError(`Jam ${formatJam(jam)} di luar jam operasional venue.`);
    }
    if (tanggal === todayStr && jam <= currentHour) {
      throw new BookingError(`Jam ${formatJam(jam)} sudah lewat.`);
    }
    const occupant = occupancy?.get(jam);
    const ownSlot = occupant?.kind === 'booking' && occupant.booking.kode === ignoreKode;
    if (occupant && !ownSlot) {
      throw new BookingError(
        occupant.kind === 'block'
          ? `Jam ${formatJam(jam)} sedang diblokir pengelola venue.`
          : `Jam ${formatJam(jam)} baru saja dipesan orang lain. Silakan pilih jam lain.`,
      );
    }
    const price = resolveSlotPrice(court.priceRules, isWeekend, jam);
    if (!price) throw new BookingError(`Tarif untuk jam ${formatJam(jam)} belum tersedia.`);
    return { jam, harga: price.harga, isPrimeTime: price.isPrimeTime };
  });
}

function generateUniqueCode(state: DemoState, now: Date): string {
  const existing = new Set(getAllBookings(state, now).map((b) => b.kode));
  for (let attempt = 0; attempt < 50; attempt++) {
    const kode = bookingCodeFromSeed(`${now.getTime()}|${Math.random()}|${attempt}`);
    if (!existing.has(kode)) return kode;
  }
  throw new BookingError('Gagal membuat kode booking. Silakan coba lagi.');
}

/** Membuat booking baru dan mengunci slotnya selama 15 menit (status menunggu_bayar). */
export function createBooking(input: CreateBookingInput, now: Date = new Date()): BookingRecord {
  const state = getDemoState();
  const nama = input.pemesanNama.trim();
  const noWa = input.pemesanNoWa.trim();
  const email = input.pemesanEmail?.trim() || null;

  if (nama.length < 2) throw new BookingError('Nama pemesan minimal 2 karakter.');
  if (nama.length > 80) throw new BookingError('Nama pemesan maksimal 80 karakter.');
  if (!isValidWaNumber(noWa)) {
    throw new BookingError('Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890.');
  }
  if (email && !EMAIL_PATTERN.test(email)) throw new BookingError('Format email tidak valid.');

  const venue = requireBookableVenue(state, input.venueSlug);
  const slots = priceSlots(state, venue, input.courtId, input.tanggal, input.hours, now);

  const addons: BookingAddonRecord[] = [];
  for (const request of input.addons ?? []) {
    if (request.qty <= 0) continue;
    const addon = venue.addons.find((a) => a.id === request.addonId && a.aktif);
    if (!addon) throw new BookingError('Tambahan (add-on) tidak ditemukan di venue ini.');
    addons.push({
      addonId: addon.id,
      nama: addon.nama,
      qty: Math.min(20, Math.floor(request.qty)),
      hargaSatuan: addon.harga,
    });
  }

  const total =
    slots.reduce((sum, s) => sum + s.harga, 0) +
    addons.reduce((sum, a) => sum + a.hargaSatuan * a.qty, 0);

  const booking: BookingRecord = {
    kode: generateUniqueCode(state, now),
    userId: input.userId ?? null,
    pemesanNama: nama,
    pemesanNoWa: noWa,
    pemesanEmail: email,
    venueId: venue.id,
    courtId: input.courtId,
    tanggal: input.tanggal,
    slots,
    addons,
    status: 'menunggu_bayar',
    total,
    dikunciSampai: new Date(now.getTime() + SLOT_LOCK_MINUTES * 60_000).toISOString(),
    sumber: 'online',
    rutinId: null,
    checkedInAt: null,
    metodeBayar: input.metode,
    dibayarPada: null,
    refundPada: null,
    createdAt: now.toISOString(),
    seed: false,
  };

  updateDemoState('bookings', (prev) => [...prev, booking]);
  return booking;
}

/**
 * Mengubah booking: booking buatan pengguna diubah langsung, booking contoh dicatat di
 * `bookingUpdates` (karena dibuat ulang dari tanggal hari ini setiap kali dibuka).
 */
export function patchBooking(kode: string, patch: Partial<BookingRecord>): void {
  const state = getDemoState();
  if (state.bookings.some((b) => b.kode === kode)) {
    updateDemoState('bookings', (prev) =>
      prev.map((b) => (b.kode === kode ? { ...b, ...patch, kode: b.kode } : b)),
    );
  } else {
    updateDemoState('bookingUpdates', (prev) => ({
      ...prev,
      [kode]: { ...prev[kode], ...patch },
    }));
  }
}

function requireBooking(kode: string, now: Date): BookingRecord {
  const booking = findBooking(getDemoState(), kode, now);
  if (!booking) throw new BookingError('Booking tidak ditemukan.');
  return booking;
}

/** Tombol "Saya sudah bayar (simulasi)". Ditolak kalau kunci 15 menit sudah habis. */
export function payBooking(
  kode: string,
  metode: OnlinePaymentMethod,
  now: Date = new Date(),
): BookingRecord {
  const booking = requireBooking(kode, now);
  const status = getEffectiveStatus(booking, now);
  if (status === 'lunas' || status === 'selesai') return booking;
  if (status === 'batal') {
    throw new BookingError(
      'Batas waktu kunci slot 15 menit sudah habis. Silakan pilih jadwal ulang.',
    );
  }
  const patch: Partial<BookingRecord> = {
    status: 'lunas',
    dikunciSampai: null,
    metodeBayar: metode,
    dibayarPada: now.toISOString(),
  };
  patchBooking(booking.kode, patch);
  return { ...booking, ...patch };
}

/** Membatalkan booking yang belum dibayar dan melepas slotnya segera. */
export function cancelPendingBooking(kode: string, now: Date = new Date()): void {
  const booking = requireBooking(kode, now);
  const status = getEffectiveStatus(booking, now);
  if (status !== 'menunggu_bayar' && status !== 'dikunci') return;
  patchBooking(booking.kode, { status: 'batal', dikunciSampai: null });
}

/**
 * Membatalkan booking lunas. Refund penuh (simulasi) hanya jika paling lambat batas jam
 * venue (24 jam) sebelum main, sesuai kebijakan refund venue.
 */
export function cancelPaidBooking(
  kode: string,
  now: Date = new Date(),
): { refunded: boolean; booking: BookingRecord } {
  const state = getDemoState();
  const booking = requireBooking(kode, now);
  const policy = getBookingPolicy(booking, findVenue(state, booking.venueId), now);
  if (!policy.canCancelPaid) {
    throw new BookingError(policy.reason ?? 'Booking ini tidak bisa dibatalkan.');
  }
  const patch: Partial<BookingRecord> = {
    status: 'batal',
    refundPada: policy.refundEligible ? now.toISOString() : null,
  };
  patchBooking(booking.kode, patch);
  return { refunded: policy.refundEligible, booking: { ...booking, ...patch } };
}

export interface RescheduleInput {
  tanggal: string;
  courtId: string;
  hours: number[];
}

/**
 * Memindahkan booking lunas ke jadwal lain (jumlah jam sama) paling lambat 24 jam sebelum main.
 * Selisih harga dicatat; di mode demo tidak ada tagihan atau refund sungguhan.
 */
export function rescheduleBooking(
  kode: string,
  input: RescheduleInput,
  now: Date = new Date(),
): { booking: BookingRecord; selisih: number } {
  const state = getDemoState();
  const booking = requireBooking(kode, now);
  const venue = findVenue(state, booking.venueId);
  const policy = getBookingPolicy(booking, venue, now);
  if (!venue || !policy.canReschedule) {
    throw new BookingError(policy.reason ?? 'Booking ini tidak bisa di-reschedule.');
  }
  const uniqueHours = Array.from(new Set(input.hours));
  if (uniqueHours.length !== booking.slots.length) {
    throw new BookingError(`Pilih ${booking.slots.length} jam, sama seperti booking awal.`);
  }

  const slots = priceSlots(state, venue, input.courtId, input.tanggal, uniqueHours, now, kode);
  const addonsTotal = booking.addons.reduce((sum, a) => sum + a.hargaSatuan * a.qty, 0);
  const total = slots.reduce((sum, s) => sum + s.harga, 0) + addonsTotal;
  const patch: Partial<BookingRecord> = {
    tanggal: input.tanggal,
    courtId: input.courtId,
    slots,
    total,
  };
  patchBooking(booking.kode, patch);
  return { booking: { ...booking, ...patch }, selisih: total - booking.total };
}

export interface BookingView {
  booking: BookingRecord;
  status: BookingStatus;
  venue: VenueRecord | null;
  venueNama: string;
  venueSlug: string;
  venueAlamat: string;
  courtNama: string;
  hours: number[];
}

/** Booking lengkap dengan nama venue/lapangan dan status efektif, untuk ditampilkan. */
export function describeBooking(state: DemoState, booking: BookingRecord, now: Date): BookingView {
  const venue = findVenue(state, booking.venueId);
  return {
    booking,
    status: getEffectiveStatus(booking, now),
    venue,
    venueNama: venue?.nama ?? 'Venue tidak ditemukan',
    venueSlug: venue?.slug ?? booking.venueId,
    venueAlamat: venue?.alamat ?? '',
    courtNama: venue?.courts.find((c) => c.id === booking.courtId)?.nama ?? 'Lapangan',
    hours: booking.slots.map((s) => s.jam).sort((a, b) => a - b),
  };
}

/** Booking milik satu akun pemain, terbaru di atas. */
export function getUserBookings(state: DemoState, userId: string, now: Date): BookingRecord[] {
  return getAllBookings(state, now)
    .filter((b) => b.userId === userId)
    .sort((a, b) => getBookingStart(b).getTime() - getBookingStart(a).getTime());
}

export function bookingStatusLabel(status: BookingStatus, checkedIn = false): string {
  if (checkedIn) return 'Sudah check-in';
  switch (status) {
    case 'lunas':
      return 'Lunas';
    case 'menunggu_bayar':
    case 'dikunci':
      return 'Menunggu pembayaran';
    case 'selesai':
      return 'Selesai';
    case 'batal':
      return 'Dibatalkan';
  }
}

export function paymentMethodLabel(metode: PaymentMethod | null): string {
  switch (metode) {
    case 'qris':
      return 'QRIS';
    case 'ewallet':
      return 'E-Wallet';
    case 'va':
      return 'Virtual Account';
    case 'tunai':
      return 'Tunai di venue';
    default:
      return '-';
  }
}
