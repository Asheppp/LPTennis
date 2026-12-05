/**
 * Dashboard Admin mode prototipe (PRD A-01 s/d A-05): verifikasi venue, status bisa booking,
 * venue unggulan beserta urutannya, pengajuan venue baru, transaksi & refund, dan pencairan.
 */
import { MITRA_PASSWORD } from '@/data/users';
import { DEFAULT_REFUND_POLICY, DEFAULT_RULES, DEMO_CONTACT } from '@/data/venues';
import { SEMARANG_CENTER } from '@/lib/geo';
import { buildStandardPriceRules } from '@/lib/pricing';
import { uniqueUsername } from './auth';
import { patchBooking, isValidWaNumber } from './booking';
import { DemoError } from './errors';
import {
  findBooking,
  findVenue,
  getAllBookings,
  getAllUsers,
  getAllVenues,
  getEffectiveStatus,
  isVenueBookable,
} from './db';
import { hashString } from './hash';
import { getVenuePayouts, type PayoutRow } from './mitra';
import { getDemoState, updateDemoState } from './state';
import type {
  BookingRecord,
  DemoState,
  UserRecord,
  VenueApplicationRecord,
  VenueRecord,
  VenueStatus,
} from './types';

export class AdminError extends DemoError {
  constructor(message: string) {
    super(message);
    this.name = 'AdminError';
  }
}

function patchVenue(venueId: string, patch: Partial<VenueRecord>): void {
  updateDemoState('venueOverrides', (prev) => ({
    ...prev,
    [venueId]: { ...prev[venueId], ...patch },
  }));
}

function requireVenue(state: DemoState, venueId: string): VenueRecord {
  const venue = findVenue(state, venueId);
  if (!venue) throw new AdminError('Venue tidak ditemukan.');
  return venue;
}

/** Venue unggulan yang tampil di hero, urut sesuai pilihan admin. */
export function getFeaturedVenues(state: DemoState): VenueRecord[] {
  return getAllVenues(state)
    .filter((v) => v.unggulan)
    .sort(
      (a, b) =>
        (a.urutanUnggulan ?? 99) - (b.urutanUnggulan ?? 99) || a.nama.localeCompare(b.nama, 'id'),
    );
}

/** Simpan urutan unggulan 1..n sesuai daftar id. */
function writeFeaturedOrder(orderedIds: string[]): void {
  updateDemoState('venueOverrides', (prev) => {
    const next = { ...prev };
    orderedIds.forEach((id, index) => {
      next[id] = { ...next[id], unggulan: true, urutanUnggulan: index + 1 };
    });
    return next;
  });
}

export type VenueFlag = 'terverifikasi' | 'bisaBooking' | 'unggulan';

/**
 * Toggle Terverifikasi / Bisa booking / Unggulan dengan aturan:
 * bisa booking butuh status mitra + terverifikasi + lapangan aktif; unggulan butuh bisa booking.
 * Mematikan syarat ikut mematikan turunannya.
 */
export function setVenueFlag(venueId: string, flag: VenueFlag, value: boolean): void {
  const state = getDemoState();
  const venue = requireVenue(state, venueId);
  const featured = getFeaturedVenues(state).map((v) => v.id);
  const withoutThis = featured.filter((id) => id !== venue.id);

  if (flag === 'terverifikasi') {
    patchVenue(
      venue.id,
      value
        ? { terverifikasi: true }
        : {
            terverifikasi: false,
            bisaBooking: false,
            unggulan: false,
            urutanUnggulan: null,
          },
    );
    if (!value) writeFeaturedOrder(withoutThis);
    return;
  }

  if (flag === 'bisaBooking') {
    if (value) {
      if (venue.status !== 'mitra') {
        throw new AdminError('Hanya venue berstatus mitra yang bisa dibooking online.');
      }
      if (!venue.terverifikasi) throw new AdminError('Verifikasi venue terlebih dahulu.');
      if (!venue.courts.some((c) => c.aktif)) {
        throw new AdminError('Venue belum punya lapangan aktif.');
      }
      patchVenue(venue.id, {
        bisaBooking: true,
        jamBuka: venue.jamBuka ?? 6,
        jamTutup: venue.jamTutup ?? 22,
      });
    } else {
      patchVenue(venue.id, { bisaBooking: false, unggulan: false, urutanUnggulan: null });
      writeFeaturedOrder(withoutThis);
    }
    return;
  }

  if (value) {
    if (!isVenueBookable(venue)) {
      throw new AdminError('Venue unggulan harus terverifikasi dan bisa dibooking.');
    }
    if (featured.includes(venue.id)) return;
    writeFeaturedOrder([...featured, venue.id]);
  } else {
    patchVenue(venue.id, { unggulan: false, urutanUnggulan: null });
    writeFeaturedOrder(withoutThis);
  }
}

/** Geser urutan venue unggulan (hero beranda). */
export function moveFeaturedVenue(venueId: string, delta: -1 | 1): void {
  const ids = getFeaturedVenues(getDemoState()).map((v) => v.id);
  const index = ids.indexOf(venueId);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= ids.length) return;
  [ids[index], ids[target]] = [ids[target]!, ids[index]!];
  writeFeaturedOrder(ids);
}

/** Ubah status kemitraan. Status selain mitra mematikan booking online dan unggulan. */
export function setVenueStatus(venueId: string, status: Exclude<VenueStatus, 'draf'>): void {
  const state = getDemoState();
  const venue = requireVenue(state, venueId);
  if (status === 'mitra') {
    patchVenue(venue.id, { status });
    return;
  }
  patchVenue(venue.id, { status, bisaBooking: false, unggulan: false, urutanUnggulan: null });
  if (venue.unggulan) {
    writeFeaturedOrder(
      getFeaturedVenues(state)
        .filter((v) => v.id !== venue.id)
        .map((v) => v.id),
    );
  }
}

export function setVenueCommission(venueId: string, komisiPersen: number): void {
  if (!Number.isFinite(komisiPersen) || komisiPersen < 0 || komisiPersen > 30) {
    throw new AdminError('Komisi harus 0–30%.');
  }
  requireVenue(getDemoState(), venueId);
  patchVenue(venueId, { komisiPersen: Math.round(komisiPersen * 10) / 10 });
}

// ---------------------------------------------------------------------------
// Pengajuan venue baru (formulir /daftar-venue → admin menyetujui → venue draf)
// ---------------------------------------------------------------------------

export interface VenueApplicationInput {
  namaPemilik: string;
  noWa: string;
  email: string;
  namaVenue: string;
  kecamatan: string;
  alamat: string;
  jumlahLapangan: number;
  pengelolaResmi: boolean;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function submitVenueApplication(
  input: VenueApplicationInput,
  now: Date = new Date(),
): VenueApplicationRecord {
  const namaPemilik = input.namaPemilik.trim();
  const namaVenue = input.namaVenue.trim();
  const email = input.email.trim().toLowerCase();
  const alamat = input.alamat.trim();
  const kecamatan = input.kecamatan.trim();
  if (namaPemilik.length < 2) throw new AdminError('Nama pemilik minimal 2 karakter.');
  if (!isValidWaNumber(input.noWa)) {
    throw new AdminError('Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890.');
  }
  if (!EMAIL_PATTERN.test(email)) throw new AdminError('Format email tidak valid.');
  if (namaVenue.length < 3) throw new AdminError('Nama venue minimal 3 karakter.');
  if (!kecamatan) throw new AdminError('Pilih kecamatan.');
  if (alamat.length < 5) throw new AdminError('Alamat minimal 5 karakter.');
  if (
    !Number.isInteger(input.jumlahLapangan) ||
    input.jumlahLapangan < 1 ||
    input.jumlahLapangan > 12
  ) {
    throw new AdminError('Jumlah lapangan 1–12.');
  }
  if (!input.pengelolaResmi) {
    throw new AdminError('Pengajuan hanya untuk pemilik atau pengelola resmi venue.');
  }
  const state = getDemoState();
  const duplicate = state.applications.some(
    (a) => a.status === 'menunggu' && a.namaVenue.toLowerCase() === namaVenue.toLowerCase(),
  );
  if (duplicate) throw new AdminError('Venue ini sudah diajukan dan sedang ditinjau admin.');

  const application: VenueApplicationRecord = {
    id: `pengajuan-${now.getTime().toString(36)}`,
    namaPemilik,
    noWa: input.noWa.trim(),
    email,
    namaVenue,
    kecamatan,
    alamat,
    jumlahLapangan: input.jumlahLapangan,
    pengelolaResmi: true,
    status: 'menunggu',
    venueId: null,
    createdAt: now.toISOString(),
  };
  updateDemoState('applications', (prev) => [...prev, application]);
  return application;
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'venue'
  );
}

/**
 * Setujui pengajuan: buat akun mitra (username dari email, kata sandi `mitra123`) dan venue berstatus draf milik akun itu.
 * Draf hanya terlihat di admin sampai statusnya diubah menjadi mitra/info saja.
 */
export function approveVenueApplication(
  applicationId: string,
  now: Date = new Date(),
): { venue: VenueRecord; owner: Omit<UserRecord, 'password'>; newAccount: boolean } {
  const state = getDemoState();
  const application = state.applications.find((a) => a.id === applicationId);
  if (!application) throw new AdminError('Pengajuan tidak ditemukan.');
  if (application.status !== 'menunggu') throw new AdminError('Pengajuan ini sudah diproses.');

  const existingUser = getAllUsers(state).find((u) => u.email.toLowerCase() === application.email);
  if (existingUser && existingUser.peran !== 'mitra') {
    throw new AdminError(`Email ${application.email} sudah dipakai akun ${existingUser.peran}.`);
  }
  const owner: UserRecord = existingUser ?? {
    id: `u-mitra-${now.getTime().toString(36)}`,
    nama: application.namaPemilik,
    username: uniqueUsername(application.email.split('@')[0] ?? '', state),
    email: application.email,
    noWa: application.noWa,
    password: MITRA_PASSWORD,
    peran: 'mitra',
  };

  const taken = new Set(getAllVenues(state).map((v) => v.slug));
  const base = slugify(application.namaVenue);
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;

  const h = hashString(slug);
  const venue: VenueRecord = {
    id: slug,
    slug,
    nama: application.namaVenue,
    kecamatan: application.kecamatan,
    alamat: application.alamat,
    kodePos: null,
    // Koordinat perkiraan di sekitar pusat kota sampai mitra mengisi lokasi tepat.
    lat: SEMARANG_CENTER.lat + ((h % 200) - 100) / 2000,
    lng: SEMARANG_CENTER.lng + (((h >>> 8) % 200) - 100) / 2000,
    googlePlaceId: null,
    jamBuka: 6,
    jamTutup: 22,
    jamLampu: '18.00–22.00',
    parkirMobil: 0,
    parkirMotor: 10,
    parkirCatatan: null,
    aturan: DEFAULT_RULES,
    catatan: 'Venue baru dari pengajuan mitra (data contoh).',
    ringkasanLapangan: null,
    kontakResmi: DEMO_CONTACT,
    status: 'draf',
    prioritasKemitraan: null,
    terverifikasi: false,
    bisaBooking: false,
    unggulan: false,
    urutanUnggulan: null,
    batasRescheduleJam: 24,
    kebijakanRefund: DEFAULT_REFUND_POLICY,
    skemaBiaya: 'komisi',
    komisiPersen: 10,
    biayaLanggananBulanan: 0,
    ownerId: owner.id,
    dataContoh: true,
    facilities: ['parkir-motor', 'toilet-ruang-ganti', 'kursi-tunggu'],
    photos: [],
    courts: Array.from({ length: application.jumlahLapangan }, (_, i) => ({
      id: `${slug}-court-${i + 1}`,
      nama: `Lapangan ${i + 1}`,
      permukaan: 'hard_court' as const,
      indoor: false,
      lampu: true,
      aktif: true,
      priceRules: buildStandardPriceRules(100_000, 160_000, 6, 22),
    })),
    addons: [],
  };

  if (!existingUser) updateDemoState('users', (prev) => [...prev, owner]);
  updateDemoState('extraVenues', (prev) => [...prev, venue]);
  updateDemoState('applications', (prev) =>
    prev.map((a) =>
      a.id === applicationId ? { ...a, status: 'disetujui', venueId: venue.id } : a,
    ),
  );
  const publicOwner: Partial<UserRecord> = { ...owner };
  delete publicOwner.password;
  return {
    venue,
    owner: publicOwner as Omit<UserRecord, 'password'>,
    newAccount: !existingUser,
  };
}

export function rejectVenueApplication(applicationId: string): void {
  const state = getDemoState();
  const application = state.applications.find((a) => a.id === applicationId);
  if (!application) throw new AdminError('Pengajuan tidak ditemukan.');
  if (application.status !== 'menunggu') throw new AdminError('Pengajuan ini sudah diproses.');
  updateDemoState('applications', (prev) =>
    prev.map((a) => (a.id === applicationId ? { ...a, status: 'ditolak' } : a)),
  );
}

/** Terbitkan venue draf menjadi venue publik (info saja dulu; booking dinyalakan terpisah). */
export function publishDraftVenue(venueId: string, status: 'mitra' | 'info_saja' = 'mitra'): void {
  const venue = requireVenue(getDemoState(), venueId);
  if (venue.status !== 'draf') throw new AdminError('Venue ini bukan draf.');
  patchVenue(venue.id, { status });
}

// ---------------------------------------------------------------------------
// Transaksi, refund, pencairan
// ---------------------------------------------------------------------------

export interface AdminBookingRow {
  booking: BookingRecord;
  status: ReturnType<typeof getEffectiveStatus>;
  venueNama: string;
}

export function getAdminBookings(state: DemoState, now: Date): AdminBookingRow[] {
  return getAllBookings(state, now)
    .map((booking) => ({
      booking,
      status: getEffectiveStatus(booking, now),
      venueNama: findVenue(state, booking.venueId)?.nama ?? booking.venueId,
    }))
    .sort(
      (a, b) =>
        b.booking.tanggal.localeCompare(a.booking.tanggal) ||
        b.booking.createdAt.localeCompare(a.booking.createdAt),
    );
}

/** Refund oleh admin (komplain): booking lunas jadi batal dengan refund penuh (simulasi). */
export function adminRefundBooking(kode: string, now: Date = new Date()): void {
  const booking = findBooking(getDemoState(), kode, now);
  if (!booking) throw new AdminError('Booking tidak ditemukan.');
  if (getEffectiveStatus(booking, now) !== 'lunas') {
    throw new AdminError('Hanya booking lunas yang bisa direfund.');
  }
  patchBooking(booking.kode, { status: 'batal', refundPada: now.toISOString() });
}

export interface AdminPayoutRow extends PayoutRow {
  venueNama: string;
}

export function getAllPayouts(state: DemoState, now: Date): AdminPayoutRow[] {
  return getAllVenues(state)
    .filter((v) => v.status === 'mitra')
    .flatMap((venue) =>
      getVenuePayouts(state, venue, now).map((p) => ({ ...p, venueNama: venue.nama })),
    );
}
