import { beforeEach, describe, expect, it } from 'vitest';
import {
  findBooking,
  findVenue,
  getAllBookings,
  getDemoState,
  getEffectiveStatus,
  getSlotOccupancy,
  resetDemoState,
} from '@/lib/store';
import {
  BookingError,
  SLOT_LOCK_MINUTES,
  cancelPaidBooking,
  cancelPendingBooking,
  createBooking,
  getBookingPolicy,
  patchBooking,
  payBooking,
  rescheduleBooking,
} from '@/lib/store/booking';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';

const VENUE = 'onosant-tennis-court';
// Sabtu 5 Des 2026, 08.00 WIB.
const NOW = new Date('2026-12-05T08:00:00+07:00');
const TODAY = getWibTodayString(NOW);

/** Cari jam kosong pertama (tanpa booking, blokir, atau isi contoh) mulai `fromHour`. */
function findFreeHours(tanggal: string, count: number, now = NOW, fromHour = 6) {
  const venue = findVenue(getDemoState(), VENUE)!;
  const court = venue.courts[0]!;
  const occupied = getSlotOccupancy(getDemoState(), venue, tanggal, now).get(court.id)!;
  const hours: number[] = [];
  for (
    let h = Math.max(fromHour, venue.jamBuka!);
    h < venue.jamTutup! && hours.length < count;
    h++
  ) {
    if (!occupied.has(h)) hours.push(h);
  }
  if (hours.length < count) throw new Error('Tidak cukup jam kosong untuk tes');
  return { courtId: court.id, hours };
}

function book(tanggal: string, count = 1, now = NOW, fromHour = 6) {
  const { courtId, hours } = findFreeHours(tanggal, count, now, fromHour);
  return createBooking(
    {
      venueSlug: VENUE,
      courtId,
      tanggal,
      hours,
      pemesanNama: 'Uji Coba',
      pemesanNoWa: '0812-3456-7890',
      metode: 'qris',
    },
    now,
  );
}

describe('booking demo: kunci slot 15 menit', () => {
  beforeEach(() => resetDemoState());

  it('membuat booking menunggu_bayar dengan kunci 15 menit dan menahan slotnya', () => {
    const booking = book(addDaysToWibDateString(TODAY, 2));
    expect(booking.kode).toMatch(/^LPT-[A-Z0-9]{5}$/);
    expect(booking.status).toBe('menunggu_bayar');
    expect(new Date(booking.dikunciSampai!).getTime() - NOW.getTime()).toBe(
      SLOT_LOCK_MINUTES * 60_000,
    );

    const venue = findVenue(getDemoState(), VENUE)!;
    const occ = getSlotOccupancy(getDemoState(), venue, booking.tanggal, NOW);
    expect(occ.get(booking.courtId)!.get(booking.slots[0]!.jam)?.kind).toBe('booking');
    expect(window.localStorage.getItem('lptennis:bookings')).toContain(booking.kode);
  });

  it('menolak slot yang sedang dikunci orang lain', () => {
    const first = book(addDaysToWibDateString(TODAY, 2));
    expect(() =>
      createBooking(
        {
          venueSlug: VENUE,
          courtId: first.courtId,
          tanggal: first.tanggal,
          hours: first.slots.map((s) => s.jam),
          pemesanNama: 'Orang Lain',
          pemesanNoWa: '081298765432',
          metode: 'va',
        },
        NOW,
      ),
    ).toThrow(BookingError);
  });

  it('setelah 15 menit tanpa bayar: status batal, slot lepas, bayar ditolak', () => {
    const booking = book(addDaysToWibDateString(TODAY, 2));
    const later = new Date(NOW.getTime() + SLOT_LOCK_MINUTES * 60_000 + 1000);
    const stored = findBooking(getDemoState(), booking.kode, later)!;
    expect(getEffectiveStatus(stored, later)).toBe('batal');

    const venue = findVenue(getDemoState(), VENUE)!;
    const occ = getSlotOccupancy(getDemoState(), venue, booking.tanggal, later);
    expect(occ.get(booking.courtId)!.get(booking.slots[0]!.jam)?.kind).not.toBe('booking');
    expect(() => payBooking(booking.kode, 'qris', later)).toThrow('15 menit');
  });

  it('bayar (simulasi) sebelum kunci habis membuat booking lunas', () => {
    const booking = book(addDaysToWibDateString(TODAY, 2));
    const paid = payBooking(booking.kode, 'ewallet', new Date(NOW.getTime() + 14 * 60_000));
    expect(paid.status).toBe('lunas');
    expect(paid.dikunciSampai).toBeNull();
    expect(findBooking(getDemoState(), booking.kode, NOW)!.metodeBayar).toBe('ewallet');
  });

  it('membatalkan booking yang belum dibayar melepas slot segera', () => {
    const booking = book(addDaysToWibDateString(TODAY, 2));
    cancelPendingBooking(booking.kode, NOW);
    expect(findBooking(getDemoState(), booking.kode, NOW)!.status).toBe('batal');
  });

  it('menolak nomor WhatsApp tidak valid dan jam yang sudah lewat', () => {
    const { courtId, hours } = findFreeHours(addDaysToWibDateString(TODAY, 1), 1);
    const base = {
      venueSlug: VENUE,
      courtId,
      tanggal: addDaysToWibDateString(TODAY, 1),
      hours,
      pemesanNama: 'Uji',
      pemesanNoWa: '12345',
      metode: 'qris' as const,
    };
    expect(() => createBooking(base, NOW)).toThrow('WhatsApp');
    expect(() =>
      createBooking({ ...base, pemesanNoWa: '081234567890', tanggal: TODAY, hours: [6] }, NOW),
    ).toThrow('sudah lewat');
  });
});

describe('booking demo: aturan reschedule & batal 24 jam', () => {
  beforeEach(() => resetDemoState());

  function paidBooking(tanggal: string, count = 1, fromHour = 6) {
    const booking = book(tanggal, count, NOW, fromHour);
    return payBooking(booking.kode, 'qris', NOW);
  }

  it('boleh reschedule bila ≥ 24 jam sebelum main, ke slot kosong dengan jumlah jam sama', () => {
    const booking = paidBooking(addDaysToWibDateString(TODAY, 3));
    const policy = getBookingPolicy(booking, findVenue(getDemoState(), VENUE), NOW);
    expect(policy.canReschedule).toBe(true);

    const target = findFreeHours(addDaysToWibDateString(TODAY, 4), 1);
    const { booking: moved } = rescheduleBooking(
      booking.kode,
      { tanggal: addDaysToWibDateString(TODAY, 4), ...target },
      NOW,
    );
    expect(moved.tanggal).toBe(addDaysToWibDateString(TODAY, 4));
    expect(findBooking(getDemoState(), booking.kode, NOW)!.slots[0]!.jam).toBe(target.hours[0]);
  });

  it('menolak reschedule kurang dari 24 jam sebelum main', () => {
    // Booking lusa, dilihat dari 23 jam sebelum jadwal main.
    const booking = paidBooking(addDaysToWibDateString(TODAY, 2));
    const start = new Date(
      `${booking.tanggal}T${String(booking.slots[0]!.jam).padStart(2, '0')}:00:00+07:00`,
    );
    const lateNow = new Date(start.getTime() - 23 * 3_600_000);
    const policy = getBookingPolicy(booking, findVenue(getDemoState(), VENUE), lateNow);
    expect(policy.canReschedule).toBe(false);
    expect(policy.reason).toContain('24 jam');

    const target = findFreeHours(addDaysToWibDateString(TODAY, 5), 1, lateNow);
    expect(() =>
      rescheduleBooking(
        booking.kode,
        { tanggal: addDaysToWibDateString(TODAY, 5), ...target },
        lateNow,
      ),
    ).toThrow('24 jam');
  });

  it('menolak reschedule dengan jumlah jam berbeda', () => {
    const booking = paidBooking(addDaysToWibDateString(TODAY, 3));
    const target = findFreeHours(addDaysToWibDateString(TODAY, 4), 2);
    expect(() =>
      rescheduleBooking(
        booking.kode,
        { tanggal: addDaysToWibDateString(TODAY, 4), ...target },
        NOW,
      ),
    ).toThrow('Pilih 1 jam');
  });

  it('batal ≥ 24 jam dapat refund penuh, < 24 jam tanpa refund', () => {
    const early = paidBooking(addDaysToWibDateString(TODAY, 3));
    expect(cancelPaidBooking(early.kode, NOW).refunded).toBe(true);

    const late = paidBooking(addDaysToWibDateString(TODAY, 2), 1, 12);
    const start = new Date(
      `${late.tanggal}T${String(late.slots[0]!.jam).padStart(2, '0')}:00:00+07:00`,
    );
    const lateNow = new Date(start.getTime() - 5 * 3_600_000);
    const result = cancelPaidBooking(late.kode, lateNow);
    expect(result.refunded).toBe(false);
    expect(findBooking(getDemoState(), late.kode, lateNow)!.status).toBe('batal');
  });

  it('perubahan booking contoh bawaan disimpan di booking-updates', () => {
    const seed = getAllBookings(getDemoState(), NOW).find((b) => b.seed)!;
    patchBooking(seed.kode, { checkedInAt: NOW.toISOString() });
    expect(findBooking(getDemoState(), seed.kode, NOW)!.checkedInAt).toBe(NOW.toISOString());
    expect(window.localStorage.getItem('lptennis:booking-updates')).toContain(seed.kode);
    expect(getDemoState().bookings).toHaveLength(0);
  });
});
