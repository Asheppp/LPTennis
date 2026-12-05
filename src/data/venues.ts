/**
 * 19 venue tenis Kota Semarang (data riset Google Maps, 4 Des 2026) dilengkapi data contoh.
 *
 * Nama, kecamatan, alamat, koordinat, dan jam buka berasal dari `venues-semarang.json`.
 * Field yang kosong (jumlah lapangan, harga, parkir, fasilitas, aturan, add-on) diisi data
 * contoh yang dibuat deterministik dari slug, jadi hasilnya selalu sama di setiap build.
 * Semua venue bertanda `dataContoh: true`. Nomor telepon asli tidak pernah ditampilkan.
 */
import { buildStandardPriceRules } from '@/lib/pricing';
import { hashString, pickInt, roundTo } from '@/lib/store/hash';
import type {
  AddonRecord,
  CourtRecord,
  CourtSurface,
  PhotoCategory,
  PhotoRecord,
  PriceRuleRecord,
  VenueRecord,
  VenueStatus,
} from '@/lib/store/types';
import venuePhotos from './venue-photos.json';
import rawData from './venues-semarang.json';

interface RawVenue {
  slug: string;
  nama: string;
  kecamatan: string;
  alamat: string;
  kode_pos: string | null;
  lat: number;
  lng: number;
  google_place_id: string | null;
  jam_operasional: { buka: string; tutup: string } | null;
  status: string;
  prioritas_kemitraan: number | null;
  lapangan: {
    jumlah: number | null;
    rincian: Array<{ permukaan: string | null; indoor: boolean; jumlah: number | null }>;
  } | null;
  catatan: string | null;
  foto: RawPhoto[];
}

/** Foto dari halaman publik, sudah diunduh ke `public/venues/{slug}/`. */
interface RawPhoto {
  file: string;
  alt: string;
  kategori: string;
  source_url: string;
  source_title: string;
}

/** 8 venue prioritas 1 yang dibuat bisa dibooking untuk demo. */
export const BOOKABLE_VENUE_SLUGS = [
  'onosant-tennis-court',
  'unity-sports-center',
  'utc-tennis-court-indoor',
  'cross-court-tennis-pickleball',
  'gor-indoor-pamularsih',
  'jjtc-bukitsari-tennis-park',
  'metro-sports',
  'srondol-bumi-indah-tennis-court',
] as const;

/** 5 venue unggulan untuk hero beranda, sesuai urutan tampil. */
export const FEATURED_VENUE_SLUGS = [
  'onosant-tennis-court',
  'jjtc-bukitsari-tennis-park',
  'unity-sports-center',
  'cross-court-tennis-pickleball',
  'gor-indoor-pamularsih',
] as const;

/** Venue yang dikelola akun mitra demo. */
export const VENUE_OWNERS: Record<string, string> = {
  'onosant-tennis-court': 'u-mitra-1',
  'unity-sports-center': 'u-mitra-2',
};

export const DEMO_CONTACT = '08xx-xxxx-xxxx';

export const DEFAULT_RULES = [
  'Wajib memakai sepatu tenis dengan sol yang tidak meninggalkan bekas.',
  'Datang 10 menit lebih awal untuk scan QR e-tiket di meja pengelola.',
  'Reschedule paling lambat 24 jam sebelum jadwal main.',
  'Dilarang membawa makanan dan minuman berwarna ke area lapangan.',
];

export const DEFAULT_REFUND_POLICY =
  'Refund penuh jika dibatalkan paling lambat 24 jam sebelum jadwal. Setelah itu tidak ada refund.';

const DEFAULT_OPEN_HOUR = 6;
const DEFAULT_CLOSE_HOUR = 22;

function parseHour(value: string | undefined): number | null {
  if (!value) return null;
  const hour = Number.parseInt(value.slice(0, 2), 10);
  return Number.isNaN(hour) ? null : hour;
}

function toSurface(value: string | null): CourtSurface {
  return value === 'clay' || value === 'rumput_sintetis' ? value : 'hard_court';
}

const SURFACE_SHORT: Record<CourtSurface, string> = {
  hard_court: 'Hard Court',
  clay: 'Clay',
  rumput_sintetis: 'Rumput Sintetis',
};

function buildCourtSpecs(raw: RawVenue): Array<{ permukaan: CourtSurface; indoor: boolean }> {
  const rincian = raw.lapangan?.rincian ?? [];
  const specs: Array<{ permukaan: CourtSurface; indoor: boolean }> = [];

  for (const part of rincian) {
    const count = part.jumlah ?? 2;
    for (let i = 0; i < count; i++) {
      specs.push({ permukaan: toSurface(part.permukaan), indoor: part.indoor });
    }
  }

  if (specs.length === 0) {
    const count = Math.min(raw.lapangan?.jumlah ?? 2, 6);
    for (let i = 0; i < count; i++) {
      specs.push({ permukaan: 'hard_court', indoor: false });
    }
  }

  return specs;
}

/**
 * Harga contoh per venue: off-peak Rp 80.000–150.000 dan prime time Rp 120.000–250.000.
 * Lapangan indoor sedikit lebih mahal.
 */
function buildPriceRules(
  slug: string,
  indoor: boolean,
  jamBuka: number,
  jamTutup: number,
): PriceRuleRecord[] {
  const baseOffPeak = roundTo(pickInt(`${slug}:offpeak`, 80, 130) * 1000, 5000);
  const offPeak = Math.min(150_000, baseOffPeak + (indoor ? 20_000 : 0));
  const prime = Math.min(
    250_000,
    Math.max(120_000, roundTo(offPeak + pickInt(`${slug}:prime`, 40, 90) * 1000, 5000)),
  );
  return buildStandardPriceRules(offPeak, prime, jamBuka, jamTutup);
}

function buildFacilities(raw: RawVenue, bookable: boolean, jamTutup: number, hasIndoor: boolean) {
  const facilities = new Set(['parkir-motor', 'toilet-ruang-ganti', 'kursi-tunggu']);
  const h = hashString(`${raw.slug}:facilities`);

  if (bookable || h % 3 !== 0) facilities.add('parkir-mobil');
  if (bookable) facilities.add('sewa-raket');
  if (jamTutup > 18) facilities.add('lampu-malam');
  if (hasIndoor || (h >> 3) % 2 === 0) facilities.add('shower');
  if ((h >> 5) % 3 !== 0) facilities.add('musala');
  if ((h >> 7) % 2 === 0 || bookable) facilities.add('kantin');
  if (raw.catatan?.toLowerCase().includes('pelatih') || (h >> 9) % 4 === 0) {
    facilities.add('pelatih');
  }

  return Array.from(facilities);
}

function buildAddons(slug: string, facilities: string[]): AddonRecord[] {
  const addons: AddonRecord[] = [];
  if (facilities.includes('sewa-raket')) {
    addons.push(
      {
        id: `${slug}-addon-raket`,
        nama: 'Sewa Raket Tenis',
        harga: 35_000,
        satuan: 'per jam',
        aktif: true,
      },
      {
        id: `${slug}-addon-bola`,
        nama: 'Bola Tenis Baru (1 Tabung)',
        harga: 45_000,
        satuan: 'per tabung',
        aktif: true,
      },
    );
  }
  if (facilities.includes('kantin')) {
    addons.push({
      id: `${slug}-addon-air`,
      nama: 'Air Mineral Dingin',
      harga: 8_000,
      satuan: 'per botol',
      aktif: true,
    });
  }
  return addons;
}

function photoCategory(index: number): PhotoCategory {
  if (index < 3) return 'lapangan';
  if (index === 3) return 'parkir';
  if (index === 4) return 'ruang_ganti';
  return 'lainnya';
}

const PHOTO_CATEGORIES: readonly PhotoCategory[] = ['lapangan', 'parkir', 'ruang_ganti', 'lainnya'];

/** Nama singkat situs asal foto untuk kredit, mis. "Trip.com". */
const SOURCE_NAMES: Record<string, string> = {
  'ayo.co.id': 'AYO Indonesia',
  'trip.com': 'Trip.com',
  'saraga.id': 'Saraga',
  'jatengprov.go.id': 'BPPLOP Jateng',
};

function photoSourceName(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, '');
  const match = Object.keys(SOURCE_NAMES).find((d) => host === d || host.endsWith(`.${d}`));
  return match ? SOURCE_NAMES[match]! : host;
}

/**
 * Foto venue: dari `foto` di venues-semarang.json (berkredit sumber) lalu foto tambahan yang
 * ditaruh di public/venues/{slug}/ tanpa entri JSON.
 */
function buildPhotos(raw: RawVenue): PhotoRecord[] {
  const urls = (venuePhotos as Record<string, string[]>)[raw.slug] ?? [];
  const credited = new Map(raw.foto.map((f) => [f.file, f]));
  return urls.map((url, index) => {
    const info = credited.get(url);
    const kategori = PHOTO_CATEGORIES.find((k) => k === info?.kategori) ?? photoCategory(index);
    return {
      id: `${raw.slug}-photo-${index + 1}`,
      url,
      alt: info?.alt ?? `Foto ${index + 1} ${raw.nama}`,
      kategori,
      ...(info ? { sumber: { nama: photoSourceName(info.source_url), url: info.source_url } } : {}),
    };
  });
}

function buildVenue(raw: RawVenue): VenueRecord {
  const bookable = (BOOKABLE_VENUE_SLUGS as readonly string[]).includes(raw.slug);
  const featuredIndex = (FEATURED_VENUE_SLUGS as readonly string[]).indexOf(raw.slug);
  const jamBuka = parseHour(raw.jam_operasional?.buka) ?? DEFAULT_OPEN_HOUR;
  const jamTutup = parseHour(raw.jam_operasional?.tutup) ?? DEFAULT_CLOSE_HOUR;

  const specs = buildCourtSpecs(raw);
  const hasIndoor = specs.some((s) => s.indoor);
  const courts: CourtRecord[] = specs.map((spec, index) => ({
    id: `${raw.slug}-court-${index + 1}`,
    nama: `Lapangan ${index + 1} · ${SURFACE_SHORT[spec.permukaan]} ${spec.indoor ? 'Indoor' : 'Outdoor'}`,
    permukaan: spec.permukaan,
    indoor: spec.indoor,
    lampu: spec.indoor || jamTutup > 18,
    aktif: true,
    priceRules: buildPriceRules(raw.slug, spec.indoor, jamBuka, jamTutup),
  }));

  const facilities = buildFacilities(raw, bookable, jamTutup, hasIndoor);
  const parkirBerbayar = hashString(`${raw.slug}:parkir`) % 3 === 0;
  const rawStatus = raw.status === 'instansi' ? 'instansi' : 'info_saja';
  const status: VenueStatus = bookable ? 'mitra' : rawStatus;

  return {
    id: raw.slug,
    slug: raw.slug,
    nama: raw.nama,
    kecamatan: raw.kecamatan,
    alamat: raw.alamat,
    kodePos: raw.kode_pos,
    lat: raw.lat,
    lng: raw.lng,
    googlePlaceId: raw.google_place_id,
    jamBuka,
    jamTutup,
    jamLampu: jamTutup > 18 ? `18.00 – ${String(jamTutup).padStart(2, '0')}.00` : null,
    parkirMobil: facilities.includes('parkir-mobil') ? pickInt(`${raw.slug}:mobil`, 4, 25) : 0,
    parkirMotor: pickInt(`${raw.slug}:motor`, 15, 60),
    parkirCatatan: parkirBerbayar
      ? 'Parkir berbayar Rp 2.000 (motor) / Rp 5.000 (mobil), di halaman depan'
      : 'Parkir gratis di halaman venue',
    aturan: DEFAULT_RULES,
    catatan: raw.catatan,
    ringkasanLapangan: null,
    kontakResmi: bookable ? DEMO_CONTACT : null,
    status,
    prioritasKemitraan: raw.prioritas_kemitraan,
    terverifikasi: bookable,
    bisaBooking: bookable,
    unggulan: featuredIndex >= 0,
    urutanUnggulan: featuredIndex >= 0 ? featuredIndex + 1 : null,
    batasRescheduleJam: 24,
    kebijakanRefund: DEFAULT_REFUND_POLICY,
    skemaBiaya: 'komisi',
    komisiPersen: 10,
    biayaLanggananBulanan: 0,
    ownerId: VENUE_OWNERS[raw.slug] ?? null,
    dataContoh: true,
    facilities,
    photos: buildPhotos(raw),
    courts,
    addons: buildAddons(raw.slug, facilities),
  };
}

export const BASE_VENUES: VenueRecord[] = (rawData.venues as RawVenue[]).map(buildVenue);
