import { beforeEach, describe, expect, it } from 'vitest';
import {
  findBooking,
  findVenue,
  getAllBookings,
  getDemoState,
  getHeroFeaturedVenues,
  getPublicVenues,
  getVenueDetailBySlug,
  resetDemoState,
  venueHref,
} from '@/lib/store';
import {
  AdminError,
  adminRefundBooking,
  approveVenueApplication,
  getFeaturedVenues,
  moveFeaturedVenue,
  publishDraftVenue,
  rejectVenueApplication,
  setVenueFlag,
  setVenueStatus,
  submitVenueApplication,
} from '@/lib/store/admin';
import { loginWithPassword } from '@/lib/store/auth';
import { getOwnedVenues } from '@/lib/store/mitra';

const NOW = new Date('2026-12-05T08:00:00+07:00');

const APPLICATION = {
  namaPemilik: 'Sari Handayani',
  noWa: '0813-1111-2222',
  email: 'sari@contoh.test',
  namaVenue: 'Lapangan Tenis Contoh Tembalang',
  kecamatan: 'Tembalang',
  alamat: 'Jl. Contoh Raya No. 5',
  jumlahLapangan: 2,
  pengelolaResmi: true,
};

describe('dashboard admin (data dummy)', () => {
  beforeEach(() => resetDemoState());

  it('toggle bisa booking dan terverifikasi mengikuti aturan', () => {
    const info = getPublicVenues(getDemoState()).find((v) => !v.terverifikasi)!;
    expect(() => setVenueFlag(info.id, 'bisaBooking', true)).toThrow(AdminError);

    setVenueStatus(info.id, 'mitra');
    setVenueFlag(info.id, 'terverifikasi', true);
    setVenueFlag(info.id, 'bisaBooking', true);
    expect(getVenueDetailBySlug(getDemoState(), info.slug, NOW)!.bisaBooking).toBe(true);

    // Mencabut verifikasi mematikan booking online dan unggulan.
    setVenueFlag(info.id, 'unggulan', true);
    setVenueFlag(info.id, 'terverifikasi', false);
    const after = findVenue(getDemoState(), info.id)!;
    expect(after.bisaBooking).toBe(false);
    expect(after.unggulan).toBe(false);
  });

  it('unggulan bisa ditambah, dihapus, dan diurutkan untuk hero', () => {
    const before = getHeroFeaturedVenues(getDemoState()).map((v) => v.slug);
    expect(before).toHaveLength(5);
    moveFeaturedVenue(before[1]!, -1);
    const moved = getHeroFeaturedVenues(getDemoState()).map((v) => v.slug);
    expect(moved.slice(0, 2)).toEqual([before[1], before[0]]);

    setVenueFlag(before[0]!, 'unggulan', false);
    const after = getFeaturedVenues(getDemoState());
    expect(after).toHaveLength(4);
    expect(after.map((v) => v.urutanUnggulan)).toEqual([1, 2, 3, 4]);
  });

  it('pengajuan disetujui jadi venue draf + akun mitra, lalu bisa diterbitkan', () => {
    const app = submitVenueApplication(APPLICATION, NOW);
    expect(window.localStorage.getItem('lptennis:pengajuan-venue')).toContain(app.id);

    const { venue, newAccount, owner: created } = approveVenueApplication(app.id, NOW);
    expect(newAccount).toBe(true);
    expect(created.username).toMatch(/^[a-z0-9._]{3,30}$/);
    expect(venue.status).toBe('draf');
    expect(getPublicVenues(getDemoState()).some((v) => v.id === venue.id)).toBe(false);
    expect(getVenueDetailBySlug(getDemoState(), venue.slug, NOW)).toBeNull();

    const owner = loginWithPassword(created.username, 'mitra123');
    expect(owner.peran).toBe('mitra');
    expect(getOwnedVenues(getDemoState(), owner.id).map((v) => v.id)).toEqual([venue.id]);

    publishDraftVenue(venue.id);
    setVenueFlag(venue.id, 'terverifikasi', true);
    setVenueFlag(venue.id, 'bisaBooking', true);
    const detail = getVenueDetailBySlug(getDemoState(), venue.slug, NOW)!;
    expect(detail.bisaBooking).toBe(true);
    expect(detail.scheduleDays).toHaveLength(7);
    expect(venueHref(venue.slug)).toBe(`/venue/baru?slug=${venue.slug}`);
    expect(venueHref('onosant-tennis-court', { jam: 19 })).toBe(
      '/venue/onosant-tennis-court?jam=19',
    );
  });

  it('menolak pengajuan tidak valid dan bisa menolak pengajuan', () => {
    expect(() => submitVenueApplication({ ...APPLICATION, noWa: '123' }, NOW)).toThrow('WhatsApp');
    expect(() => submitVenueApplication({ ...APPLICATION, pengelolaResmi: false }, NOW)).toThrow(
      'pengelola resmi',
    );
    const app = submitVenueApplication(APPLICATION, NOW);
    rejectVenueApplication(app.id);
    expect(getDemoState().applications[0]!.status).toBe('ditolak');
    expect(() => approveVenueApplication(app.id, NOW)).toThrow('sudah diproses');
  });

  it('refund admin membatalkan booking lunas', () => {
    const paid = getAllBookings(getDemoState(), NOW).find((b) => b.status === 'lunas')!;
    adminRefundBooking(paid.kode, NOW);
    const after = findBooking(getDemoState(), paid.kode, NOW)!;
    expect(after.status).toBe('batal');
    expect(after.refundPada).not.toBeNull();
  });
});
