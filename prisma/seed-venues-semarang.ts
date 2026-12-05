import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CourtSurface, PrismaClient, VenueStatus } from '@prisma/client';

interface RawRincianLapangan {
  permukaan: 'hard_court' | 'clay' | 'rumput_sintetis' | null;
  indoor: boolean;
  jumlah: number | null;
}

interface RawSemarangVenue {
  slug: string;
  nama: string;
  kecamatan: string;
  kota: string;
  alamat: string;
  kode_pos: string | null;
  lat: number;
  lng: number;
  google_place_id: string | null;
  jam_operasional: { buka: string; tutup: string } | null;
  status: 'info_saja' | 'instansi';
  prioritas_kemitraan: number | null;
  terverifikasi: boolean;
  bisa_booking: boolean;
  unggulan: boolean;
  lapangan: {
    jumlah: number | null;
    rincian: RawRincianLapangan[];
  };
  catatan: string | null;
}

interface SemarangJsonFile {
  venues: RawSemarangVenue[];
}

const DEMO_VENUE_SLUGS = ['venue-a', 'venue-b', 'venue-c', 'venue-d', 'venue-e', 'venue-f'];

function parseHourString(hhmm: string): number | null {
  const match = /^(\d{2}):\d{2}$/.exec(hhmm.trim());
  if (!match) return null;
  const hour = Number.parseInt(match[1]!, 10);
  return Number.isNaN(hour) ? null : hour;
}

function formatPermukaanText(permukaan: RawRincianLapangan['permukaan']): string {
  if (permukaan === 'hard_court') return 'hard court';
  if (permukaan === 'clay') return 'clay';
  if (permukaan === 'rumput_sintetis') return 'rumput sintetis';
  return '';
}

function buildRingkasanLapangan(lapangan: RawSemarangVenue['lapangan']): string {
  const hasKnownCounts = lapangan.rincian.some((r) => typeof r.jumlah === 'number' && r.jumlah > 0);
  if (hasKnownCounts && typeof lapangan.jumlah === 'number') {
    const parts = lapangan.rincian
      .filter((r) => typeof r.jumlah === 'number' && r.jumlah > 0)
      .map((r) => {
        const env = r.indoor ? 'indoor' : 'outdoor';
        const surf = formatPermukaanText(r.permukaan);
        return `${r.jumlah} ${env}${surf ? ` (${surf})` : ''}`;
      });
    return `${lapangan.jumlah} lapangan · ${parts.join(', ')}`;
  }

  if (lapangan.rincian.length > 0) {
    const hasIndoor = lapangan.rincian.some((r) => r.indoor);
    const hasOutdoor = lapangan.rincian.some((r) => !r.indoor);
    const envLabel =
      hasIndoor && hasOutdoor ? 'Indoor & outdoor' : hasIndoor ? 'Indoor' : 'Outdoor';
    const surfaces = Array.from(
      new Set(lapangan.rincian.map((r) => formatPermukaanText(r.permukaan)).filter(Boolean)),
    );
    const surfacePart = surfaces.length > 0 ? ` (${surfaces.join(', ')})` : '';
    return `${envLabel}${surfacePart}, jumlah belum diketahui`;
  }

  if (typeof lapangan.jumlah === 'number' && lapangan.jumlah > 0) {
    return `${lapangan.jumlah} lapangan (jenis belum dirinci)`;
  }

  return 'Jumlah & jenis lapangan belum diketahui';
}

export async function seedSemarangVenues(prisma: PrismaClient) {
  // Data contoh tidak boleh menjadi venue unggulan di data Semarang.
  await prisma.venue.updateMany({
    where: { slug: { in: DEMO_VENUE_SLUGS } },
    data: { unggulan: false, urutanUnggulan: null },
  });

  const jsonPath = path.join(process.cwd(), 'prisma', 'data', 'venues-semarang.json');
  const raw = readFileSync(jsonPath, 'utf-8');
  const parsed = JSON.parse(raw) as SemarangJsonFile;

  let count = 0;

  for (const item of parsed.venues) {
    const jamBuka = item.jam_operasional ? parseHourString(item.jam_operasional.buka) : null;
    const jamTutup = item.jam_operasional ? parseHourString(item.jam_operasional.tutup) : null;
    const ringkasanLapangan = buildRingkasanLapangan(item.lapangan);

    const venue = await prisma.venue.upsert({
      where: { slug: item.slug },
      update: {
        nama: item.nama,
        kecamatan: item.kecamatan,
        alamat: item.alamat,
        kodePos: item.kode_pos,
        lat: item.lat,
        lng: item.lng,
        googlePlaceId: item.google_place_id,
        jamBuka,
        jamTutup,
        status: item.status as VenueStatus,
        prioritasKemitraan: item.prioritas_kemitraan,
        terverifikasi: false,
        bisaBooking: false,
        unggulan: false,
        urutanUnggulan: null,
        kontakResmi: null,
        catatan: item.catatan,
        ringkasanLapangan,
      },
      create: {
        slug: item.slug,
        nama: item.nama,
        kecamatan: item.kecamatan,
        alamat: item.alamat,
        kodePos: item.kode_pos,
        lat: item.lat,
        lng: item.lng,
        googlePlaceId: item.google_place_id,
        jamBuka,
        jamTutup,
        status: item.status as VenueStatus,
        prioritasKemitraan: item.prioritas_kemitraan,
        terverifikasi: false,
        bisaBooking: false,
        unggulan: false,
        urutanUnggulan: null,
        kontakResmi: null,
        catatan: item.catatan,
        ringkasanLapangan,
      },
    });

    // Buat baris courts hanya bila jumlah di rincian diketahui (bukan null)
    const courtsToCreate: Array<{
      venueId: string;
      nama: string;
      permukaan: CourtSurface | null;
      indoor: boolean;
      lampu: boolean;
    }> = [];

    if (item.lapangan.jumlah !== null) {
      let seq = 1;
      for (const detail of item.lapangan.rincian) {
        if (typeof detail.jumlah === 'number' && detail.jumlah > 0) {
          for (let i = 0; i < detail.jumlah; i++) {
            courtsToCreate.push({
              venueId: venue.id,
              nama: `Lapangan ${seq}`,
              permukaan: detail.permukaan as CourtSurface | null,
              indoor: detail.indoor,
              lampu: true,
            });
            seq += 1;
          }
        }
      }
    }

    const existingBookingCount = await prisma.booking.count({ where: { venueId: venue.id } });
    if (existingBookingCount === 0) {
      await prisma.court.deleteMany({ where: { venueId: venue.id } });
      if (courtsToCreate.length > 0) {
        await prisma.court.createMany({ data: courtsToCreate });
      }
    }

    count += 1;
  }

  console.log(`Seed Semarang selesai: ${count} venue nyata di-upsert.`);
  return count;
}

const isCliEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isCliEntry) {
  const prisma = new PrismaClient();
  seedSemarangVenues(prisma)
    .catch((err) => {
      console.error('Seed Semarang gagal:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
