import { beforeEach, describe, expect, it } from 'vitest';
import { buildSeedBookings } from '@/data/bookings-seed';
import { DEMO_USERS } from '@/data/users';
import { BASE_VENUES } from '@/data/venues';
import {
  EMPTY_STATE,
  getAllBookings,
  getDemoState,
  getHeroFeaturedVenues,
  getSlotOccupancy,
  getVenueDetailBySlug,
  isDemoFilledSlot,
  queryVenuesWithAvailability,
  resetDemoState,
  updateDemoState,
} from '@/lib/store';
import { parseVenueSearchParams } from '@/lib/venues';

// Rabu 9 Des 2026, 07.00 WIB
const NOW = new Date('2026-12-09T00:00:00.000Z');
const TODAY = '2026-12-09';

describe('data statis venue', () => {
  it('memuat 19 venue Semarang, semua bertanda data contoh', () => {
    expect(BASE_VENUES).toHaveLength(19);
    expect(BASE_VENUES.every((v) => v.dataContoh)).toBe(true);
  });

  it('membuat 8 venue prioritas 1 bisa booking dan terverifikasi, 5 di antaranya unggulan', () => {
    const bookable = BASE_VENUES.filter((v) => v.bisaBooking && v.terverifikasi);
    expect(bookable).toHaveLength(8);
    expect(bookable.every((v) => v.prioritasKemitraan === 1)).toBe(true);

    const featured = BASE_VENUES.filter((v) => v.unggulan);
    expect(featured).toHaveLength(5);
    expect(featured.every((v) => v.bisaBooking)).toBe(true);
    expect(getHeroFeaturedVenues(EMPTY_STATE).map((s) => s.urutan)).toEqual([1, 2, 3, 4, 5]);
  });

  it('memakai harga dalam rentang PRD dan tidak menampilkan nomor telepon asli', () => {
    for (const venue of BASE_VENUES) {
      expect(venue.kontakResmi === null || venue.kontakResmi === '08xx-xxxx-xxxx').toBe(true);
      for (const court of venue.courts) {
        for (const rule of court.priceRules) {
          if (rule.isPrimeTime) {
            expect(rule.hargaPerJam).toBeGreaterThanOrEqual(120_000);
            expect(rule.hargaPerJam).toBeLessThanOrEqual(250_000);
          } else {
            expect(rule.hargaPerJam).toBeGreaterThanOrEqual(80_000);
            expect(rule.hargaPerJam).toBeLessThanOrEqual(150_000);
          }
        }
      }
    }
  });

  it('menyediakan 1 pemain, 2 mitra (masing-masing 1 venue), dan 1 admin', () => {
    expect(DEMO_USERS.filter((u) => u.peran === 'pemain')).toHaveLength(1);
    expect(DEMO_USERS.filter((u) => u.peran === 'admin')).toHaveLength(1);
    const mitra = DEMO_USERS.filter((u) => u.peran === 'mitra');
    expect(mitra).toHaveLength(2);
    for (const user of mitra) {
      expect(BASE_VENUES.filter((v) => v.ownerId === user.id)).toHaveLength(1);
    }
    // Username unik; kata sandi = peran + "123"
    expect(new Set(DEMO_USERS.map((u) => u.username)).size).toBe(DEMO_USERS.length);
    expect(DEMO_USERS.every((u) => u.password === `${u.peran}123`)).toBe(true);
  });
});

describe('booking contoh dan slot deterministik', () => {
  it('membuat sekitar 40 booking contoh untuk 7 hari ke depan, sama setiap kali dibuat', () => {
    const first = buildSeedBookings(BASE_VENUES, TODAY);
    const second = buildSeedBookings(BASE_VENUES, TODAY);
    expect(first).toEqual(second);
    expect(first.length).toBeGreaterThanOrEqual(30);
    expect(first.length).toBeLessThanOrEqual(50);
    expect(first.every((b) => b.tanggal >= TODAY && b.tanggal <= '2026-12-15')).toBe(true);
    expect(new Set(first.map((b) => b.kode)).size).toBe(first.length);
    expect(first.every((b) => /^LPT-[A-HJ-NP-Z2-9]{5}$/.test(b.kode))).toBe(true);
  });

  it('mengisi sekitar 30% slot secara deterministik dari hash', () => {
    let filled = 0;
    let total = 0;
    for (const venue of BASE_VENUES.filter((v) => v.bisaBooking)) {
      for (const court of venue.courts) {
        for (let jam = venue.jamBuka!; jam < venue.jamTutup!; jam++) {
          const a = isDemoFilledSlot(venue.slug, court.id, '2026-12-20', jam);
          const b = isDemoFilledSlot(venue.slug, court.id, '2026-12-20', jam);
          expect(a).toBe(b);
          total += 1;
          if (a) filled += 1;
        }
      }
    }
    const ratio = filled / total;
    expect(ratio).toBeGreaterThan(0.2);
    expect(ratio).toBeLessThan(0.4);
  });

  it('menghasilkan jadwal venue yang sama setiap kali halaman dibuka', () => {
    const first = getVenueDetailBySlug(EMPTY_STATE, 'onosant-tennis-court', NOW);
    const second = getVenueDetailBySlug(EMPTY_STATE, 'onosant-tennis-court', NOW);
    expect(first?.scheduleDays).toHaveLength(7);
    expect(first?.scheduleDays).toEqual(second?.scheduleDays);
  });

  it('menandai slot booking contoh sebagai terisi', () => {
    const booking = getAllBookings(EMPTY_STATE, NOW).find((b) => b.tanggal > TODAY)!;
    const venue = BASE_VENUES.find((v) => v.id === booking.venueId)!;
    const occupancy = getSlotOccupancy(EMPTY_STATE, venue, booking.tanggal, NOW);
    const occupant = occupancy.get(booking.courtId)?.get(booking.slots[0]!.jam);
    expect(occupant).toEqual({ kind: 'booking', booking });
  });

  it('tidak menampilkan venue info saja saat filter "hanya bisa dibooking" aktif', () => {
    const filters = parseVenueSearchParams({}, TODAY);
    const onlyBookable = queryVenuesWithAvailability(EMPTY_STATE, filters, NOW);
    expect(onlyBookable).toHaveLength(8);
    const all = queryVenuesWithAvailability(
      EMPTY_STATE,
      parseVenueSearchParams({ booking: 'semua' }, TODAY),
      NOW,
    );
    expect(all).toHaveLength(19);
    expect(all.slice(0, 8).every((v) => v.bisaBooking)).toBe(true);
  });
});

describe('penyimpanan localStorage', () => {
  beforeEach(() => {
    resetDemoState();
  });

  it('menyimpan perubahan dengan kunci berawalan lptennis: dan langsung memengaruhi data', () => {
    updateDemoState('venueOverrides', (prev) => ({
      ...prev,
      'metro-sports': { unggulan: true, urutanUnggulan: 0 },
    }));

    expect(window.localStorage.getItem('lptennis:venue-overrides')).toContain('metro-sports');
    expect(getHeroFeaturedVenues(getDemoState())[0]?.slug).toBe('metro-sports');
  });

  it('reset data demo menghapus semua kunci lptennis: dan mengembalikan data awal', () => {
    updateDemoState('venueOverrides', () => ({ 'metro-sports': { nama: 'Diubah' } }));
    window.localStorage.setItem('kunci-lain', 'tetap');

    resetDemoState();

    const remaining = Object.keys(window.localStorage).filter((k) => k.startsWith('lptennis:'));
    expect(remaining).toEqual([]);
    expect(window.localStorage.getItem('kunci-lain')).toBe('tetap');
    expect(getDemoState().venueOverrides).toEqual({});
  });
});
