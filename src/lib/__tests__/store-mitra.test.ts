import { beforeEach, describe, expect, it } from 'vitest';
import {
  findBooking,
  findVenue,
  getAllBookings,
  getDemoState,
  getSlotOccupancy,
  getVenueDetailBySlug,
  resetDemoState,
} from '@/lib/store';
import { createBooking, payBooking } from '@/lib/store/booking';
import {
  checkInBooking,
  createBlock,
  createWalkIn,
  getMitraDashboard,
  getOwnedVenues,
  getVenuePayouts,
  MitraError,
  parseCheckInCode,
  removeBlock,
  requestPayout,
  saveCourt,
  saveVenueProfile,
} from '@/lib/store/mitra';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';

const MITRA = 'u-mitra-1';
const VENUE = 'onosant-tennis-court';
const NOW = new Date('2026-12-05T08:00:00+07:00');
const TODAY = getWibTodayString(NOW);

function freeHour(tanggal: string, fromHour = 9) {
  const venue = findVenue(getDemoState(), VENUE)!;
  const court = venue.courts[0]!;
  const occ = getSlotOccupancy(getDemoState(), venue, tanggal, NOW).get(court.id)!;
  for (let h = fromHour; h < venue.jamTutup!; h++) if (!occ.has(h)) return { courtId: court.id, h };
  throw new Error('tidak ada jam kosong');
}

describe('dashboard mitra (data dummy)', () => {
  beforeEach(() => resetDemoState());

  it('mitra hanya mengelola venue miliknya', () => {
    expect(getOwnedVenues(getDemoState(), MITRA).map((v) => v.slug)).toEqual([VENUE]);
    expect(() =>
      createBlock('u-mitra-2', {
        venueId: VENUE,
        courtId: `${VENUE}-court-1`,
        tanggal: TODAY,
        jamMulai: 20,
        jamSelesai: 21,
        alasan: 'x',
      }),
    ).toThrow(MitraError);
  });

  it('walk-in langsung mengisi slot di halaman pemain', () => {
    const tanggal = addDaysToWibDateString(TODAY, 1);
    const { courtId, h } = freeHour(tanggal);
    const booking = createWalkIn(
      MITRA,
      {
        venueId: VENUE,
        courtId,
        tanggal,
        hours: [h],
        pemesanNama: 'Budi',
        pemesanNoWa: '',
        metode: 'tunai',
        sudahBayar: true,
        bookingRutin: false,
      },
      NOW,
    );
    expect(booking.sumber).toBe('walk_in');
    const detail = getVenueDetailBySlug(getDemoState(), VENUE, NOW)!;
    const slot = detail.scheduleDays
      .find((d) => d.dateStr === tanggal)!
      .courts.find((c) => c.courtId === courtId)!
      .slots.find((s) => s.hour === h)!;
    expect(slot.status).toBe('booked');
  });

  it('blokir slot menutup jam untuk pemain dan bisa dibuka lagi', () => {
    const tanggal = addDaysToWibDateString(TODAY, 2);
    const { courtId, h } = freeHour(tanggal);
    const block = createBlock(
      MITRA,
      { venueId: VENUE, courtId, tanggal, jamMulai: h, jamSelesai: h + 1, alasan: 'Perawatan' },
      NOW,
    );
    const venue = findVenue(getDemoState(), VENUE)!;
    expect(getSlotOccupancy(getDemoState(), venue, tanggal, NOW).get(courtId)!.get(h)?.kind).toBe(
      'block',
    );
    const dash = getMitraDashboard(getDemoState(), venue, tanggal, NOW);
    expect(dash.rows[0]!.cells.find((c) => c.hour === h)?.status).toBe('blocked');

    removeBlock(MITRA, block.id);
    expect(
      getSlotOccupancy(getDemoState(), venue, tanggal, NOW).get(courtId)!.get(h)?.kind,
    ).not.toBe('block');
  });

  it('check-in memakai kode atau isi QR, hanya untuk booking lunas hari ini', () => {
    const { courtId, h } = freeHour(TODAY, 10);
    const booking = createBooking(
      {
        venueSlug: VENUE,
        courtId,
        tanggal: TODAY,
        hours: [h],
        pemesanNama: 'Raka',
        pemesanNoWa: '081234567890',
        metode: 'qris',
      },
      NOW,
    );
    expect(() => checkInBooking(MITRA, VENUE, booking.kode, NOW)).toThrow('belum lunas');
    payBooking(booking.kode, 'qris', NOW);

    const qr = JSON.stringify({ kode: booking.kode, venue: VENUE, tanggal: TODAY });
    expect(parseCheckInCode(qr)).toBe(booking.kode);
    checkInBooking(MITRA, VENUE, qr, NOW);
    expect(findBooking(getDemoState(), booking.kode, NOW)!.checkedInAt).not.toBeNull();
    expect(() => checkInBooking(MITRA, VENUE, booking.kode, NOW)).toThrow('sudah check-in');
  });

  it('ubah tarif dan profil langsung tampil di detail venue', () => {
    const venue = findVenue(getDemoState(), VENUE)!;
    const court = venue.courts[0]!;
    saveCourt(MITRA, VENUE, {
      courtId: court.id,
      nama: 'Lapangan Utama',
      permukaan: 'clay',
      indoor: false,
      lampu: true,
      aktif: true,
      offPeak: 95_000,
      prime: 175_000,
    });
    saveVenueProfile(MITRA, VENUE, {
      alamat: 'Jl. Contoh No. 1, Semarang',
      jamBuka: 7,
      jamTutup: 21,
      jamLampu: '',
      parkirMobil: 12,
      parkirMotor: 30,
      parkirCatatan: '',
      aturan: ['Pakai sepatu tenis'],
      kebijakanRefund: 'Refund penuh H-1',
      batasRescheduleJam: 24,
      facilities: ['parkir-mobil', 'shower'],
    });
    const detail = getVenueDetailBySlug(getDemoState(), VENUE, NOW)!;
    expect(detail.alamat).toBe('Jl. Contoh No. 1, Semarang');
    expect(detail.jamBuka).toBe(7);
    expect(detail.courts.find((c) => c.id === court.id)?.nama).toBe('Lapangan Utama');
    expect(detail.startingPrice).toBeLessThanOrEqual(95_000);
    const slots = detail.scheduleDays[1]!.courts.find((c) => c.courtId === court.id)!.slots;
    expect(slots[0]!.hour).toBe(7);
    expect(slots.some((s) => s.price === 175_000)).toBe(true);
    expect(window.localStorage.getItem('lptennis:venue-overrides')).toContain('Lapangan Utama');
  });

  it('pencairan dihitung dari booking online lunas dikurangi komisi', () => {
    const state = getDemoState();
    const venue = findVenue(state, VENUE)!;
    const payouts = getVenuePayouts(state, venue, NOW);
    const onlinePaid = getAllBookings(state, NOW).filter(
      (b) => b.venueId === VENUE && b.status === 'lunas' && b.metodeBayar !== 'tunai',
    );
    const gross = onlinePaid.reduce((s, b) => s + b.total, 0);
    expect(payouts.reduce((s, p) => s + p.kotor, 0)).toBe(gross);
    for (const p of payouts) expect(p.bersih).toBe(p.kotor - Math.round(p.kotor * 0.1));

    if (payouts[0]) {
      requestPayout(MITRA, VENUE, payouts[0].id);
      expect(getVenuePayouts(getDemoState(), venue, NOW)[0]!.status).toBe('diproses');
      expect(() => requestPayout(MITRA, VENUE, payouts[0]!.id)).toThrow('sudah diajukan');
    }
  });
});
