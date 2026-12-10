import { afterEach, describe, expect, it } from 'vitest';
import { BASE_VENUES } from '@/data/venues';
import {
  EMPTY_STATE,
  getAllBookings,
  getAllVenues,
  getSlotOccupancy,
  getVenueDetailBySlug,
  venueHref,
} from '@/lib/store';
import { KATALOG_PROTOTIPE, setKatalog, type KatalogVenue } from '@/lib/store/katalog';
import type { VenueRecord } from '@/lib/store/types';

// Senin 7 Des 2026, 08.00 WIB
const NOW = new Date('2026-12-07T01:00:00.000Z');
const TANGGAL = '2026-12-08';

function venueSupabase(): VenueRecord {
  const base = BASE_VENUES.find((v) => v.slug === 'onosant-tennis-court')!;
  return {
    ...base,
    id: '11111111-1111-4111-8111-111111111111',
    courts: base.courts.map((c, i) => ({ ...c, id: `22222222-2222-4222-8222-00000000000${i}` })),
  };
}

function katalogSupabase(venue: VenueRecord): KatalogVenue {
  return {
    sumber: 'supabase',
    venues: [venue],
    facilities: KATALOG_PROTOTIPE.facilities,
    slotTerisi: [
      { courtId: venue.courts[0]!.id, tanggal: TANGGAL, jam: 19, status: 'diblokir' },
      { courtId: venue.courts[0]!.id, tanggal: TANGGAL, jam: 20, status: 'terisi' },
    ],
    dimuatPada: NOW.toISOString(),
  };
}

describe('katalog venue', () => {
  afterEach(() => {
    setKatalog(KATALOG_PROTOTIPE);
  });

  it('bawaan memakai data prototipe (19 venue dengan slot contoh)', () => {
    expect(getAllVenues(EMPTY_STATE)).toHaveLength(19);
    const venue = getAllVenues(EMPTY_STATE).find((v) => v.slug === 'onosant-tennis-court')!;
    const occupancy = getSlotOccupancy(EMPTY_STATE, venue, TANGGAL, NOW);
    const kinds = [...occupancy.values()].flatMap((m) => [...m.values()].map((o) => o.kind));
    expect(kinds).toContain('demo');
  });

  it('dengan katalog Supabase: venue dari katalog, tanpa booking dan slot contoh', () => {
    const venue = venueSupabase();
    setKatalog(katalogSupabase(venue));

    expect(getAllVenues(EMPTY_STATE).map((v) => v.id)).toEqual([venue.id]);
    expect(getAllBookings(EMPTY_STATE, NOW)).toEqual([]);

    const occupancy = getSlotOccupancy(EMPTY_STATE, venue, TANGGAL, NOW);
    const lapangan1 = occupancy.get(venue.courts[0]!.id)!;
    expect(lapangan1.get(19)).toEqual({ kind: 'database', status: 'diblokir' });
    expect(lapangan1.get(20)).toEqual({ kind: 'database', status: 'terisi' });
    const kinds = [...occupancy.values()].flatMap((m) => [...m.values()].map((o) => o.kind));
    expect(kinds).not.toContain('demo');
  });

  it('jam terisi dari database tampil sebagai "booked" di jadwal publik', () => {
    const venue = venueSupabase();
    setKatalog(katalogSupabase(venue));
    const detail = getVenueDetailBySlug(EMPTY_STATE, venue.slug, NOW)!;
    const hari = detail.scheduleDays.find((d) => d.dateStr === TANGGAL)!;
    const court = hari.courts.find((c) => c.courtId === venue.courts[0]!.id)!;
    expect(court.slots.find((s) => s.hour === 19)?.status).toBe('booked');
    expect(court.slots.find((s) => s.hour === 18)?.status).not.toBe('booked');
  });

  it('venueHref memakai /venue/{slug} untuk venue di katalog', () => {
    const venue = venueSupabase();
    setKatalog(katalogSupabase(venue));
    expect(venueHref(venue.slug)).toBe(`/venue/${venue.slug}`);
    expect(venueHref('metro-sports')).toBe('/venue/baru?slug=metro-sports');
  });
});
