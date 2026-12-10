/**
 * Dashboard Mitra mode prototipe (PRD M-01 s/d M-08): papan jadwal, walk-in, blokir slot,
 * check-in, lapangan & tarif, profil venue, serta pembayaran & pencairan. Semua perubahan
 * masuk ke store, jadi langsung terlihat di halaman pemain (juga di tab lain).
 */
import { formatJam } from '@/lib/format';
import { buildStandardPriceRules, summarizeCourtPrices } from '@/lib/pricing';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';
import { DemoError } from './errors';
import {
  BookingError,
  getBookingStart,
  isValidWaNumber,
  patchBooking,
  priceSlots,
} from './booking';
import {
  findBooking,
  findVenue,
  getAllBookings,
  getAllVenues,
  getEffectiveStatus,
  getSlotOccupancy,
} from './db';
import { bookingCodeFromSeed } from './hash';
import { getDemoState, updateDemoState } from './state';
import type {
  BookingRecord,
  BookingStatus,
  CourtRecord,
  CourtSurface,
  DemoState,
  PaymentMethod,
  PayoutStatus,
  PhotoCategory,
  SlotBlockRecord,
  VenueRecord,
} from './types';

export class MitraError extends DemoError {
  constructor(message: string) {
    super(message);
    this.name = 'MitraError';
  }
}

export type ScheduleCellStatus = 'paid' | 'wait' | 'member' | 'blocked' | 'demo' | 'past' | 'empty';

export interface ScheduleCell {
  hour: number;
  status: ScheduleCellStatus;
  bookingKode?: string;
  customerName?: string;
  blockId?: string;
  blockReason?: string;
}

export interface MitraBookingRow {
  kode: string;
  tanggal: string;
  courtNama: string;
  hours: number[];
  pemesanNama: string;
  pemesanNoWa: string;
  sumber: BookingRecord['sumber'];
  rutin: boolean;
  status: BookingStatus;
  metodeBayar: PaymentMethod | null;
  total: number;
  checkedInAt: string | null;
}

export interface PayoutRow {
  id: string;
  periodeMulai: string;
  periodeSelesai: string;
  jumlahTransaksi: number;
  kotor: number;
  komisi: number;
  bersih: number;
  status: PayoutStatus;
}

export interface MitraDashboard {
  venue: VenueRecord;
  tanggal: string;
  todayStr: string;
  dates: string[];
  hours: number[];
  rows: Array<{ courtId: string; courtNama: string; cells: ScheduleCell[] }>;
  kpis: {
    bookingsCount: number;
    occupancyPercent: number;
    revenueDay: number;
    waitingCount: number;
  };
  dayBookings: MitraBookingRow[];
  allBookings: MitraBookingRow[];
  payouts: PayoutRow[];
}

/** Venue yang dikelola akun mitra ini. */
export function getOwnedVenues(state: DemoState, userId: string): VenueRecord[] {
  return getAllVenues(state).filter((v) => v.ownerId === userId);
}

function requireOwnedVenue(state: DemoState, userId: string, venueId: string): VenueRecord {
  const venue = findVenue(state, venueId);
  if (!venue || venue.ownerId !== userId) {
    throw new MitraError('Venue ini tidak dikelola oleh akun kamu.');
  }
  return venue;
}

function toRow(venue: VenueRecord, booking: BookingRecord, now: Date): MitraBookingRow {
  return {
    kode: booking.kode,
    tanggal: booking.tanggal,
    courtNama: venue.courts.find((c) => c.id === booking.courtId)?.nama ?? 'Lapangan',
    hours: booking.slots.map((s) => s.jam).sort((a, b) => a - b),
    pemesanNama: booking.pemesanNama,
    pemesanNoWa: booking.pemesanNoWa,
    sumber: booking.sumber,
    rutin: booking.rutinId !== null,
    status: getEffectiveStatus(booking, now),
    metodeBayar: booking.metodeBayar,
    total: booking.total,
    checkedInAt: booking.checkedInAt,
  };
}

/** Senin dari minggu tanggal tersebut (YYYY-MM-DD). */
function weekStart(dateStr: string): string {
  const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  return addDaysToWibDateString(dateStr, -((day + 6) % 7));
}

/**
 * Pencairan per minggu, dihitung dari booking online yang lunas dikurangi komisi LP Tennis.
 * Walk-in tunai tidak masuk karena dibayar langsung di venue.
 */
export function getVenuePayouts(state: DemoState, venue: VenueRecord, now: Date): PayoutRow[] {
  const groups = new Map<string, BookingRecord[]>();
  for (const booking of getAllBookings(state, now)) {
    if (booking.venueId !== venue.id) continue;
    const status = getEffectiveStatus(booking, now);
    if (status !== 'lunas' && status !== 'selesai') continue;
    if (booking.metodeBayar === 'tunai' || booking.metodeBayar === null) continue;
    const key = weekStart(booking.tanggal);
    groups.set(key, [...(groups.get(key) ?? []), booking]);
  }

  return Array.from(groups.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([start, bookings]) => {
      const kotor = bookings.reduce((sum, b) => sum + b.total, 0);
      const komisi =
        venue.skemaBiaya === 'komisi' ? Math.round((kotor * venue.komisiPersen) / 100) : 0;
      const id = `${venue.id}|${start}`;
      return {
        id,
        periodeMulai: start,
        periodeSelesai: addDaysToWibDateString(start, 6),
        jumlahTransaksi: bookings.length,
        kotor,
        komisi,
        bersih: kotor - komisi,
        status: state.payoutUpdates[id] ?? 'menunggu',
      };
    });
}

/** Semua data Dashboard Mitra untuk satu venue dan satu tanggal. */
export function getMitraDashboard(
  state: DemoState,
  venue: VenueRecord,
  tanggal: string,
  now: Date,
): MitraDashboard {
  const todayStr = getWibTodayString(now);
  const dates = Array.from({ length: 7 }, (_, i) => addDaysToWibDateString(todayStr, i));
  const jamBuka = venue.jamBuka ?? 6;
  const jamTutup = venue.jamTutup ?? 22;
  const hours = Array.from({ length: Math.max(0, jamTutup - jamBuka) }, (_, i) => jamBuka + i);
  const activeCourts = venue.courts.filter((c) => c.aktif);
  const occupancy = getSlotOccupancy(state, venue, tanggal, now);

  let occupied = 0;
  const rows = activeCourts.map((court) => {
    const courtMap = occupancy.get(court.id);
    const cells: ScheduleCell[] = hours.map((hour) => {
      const occ = courtMap?.get(hour);
      if (!occ) return { hour, status: 'empty' };
      if (occ.kind === 'past') return { hour, status: 'past' };
      occupied += 1;
      if (occ.kind === 'demo') return { hour, status: 'demo' };
      if (occ.kind === 'database') {
        return {
          hour,
          status: occ.status === 'diblokir' ? 'blocked' : occ.status === 'terisi' ? 'paid' : 'wait',
        };
      }
      if (occ.kind === 'block') {
        return { hour, status: 'blocked', blockId: occ.block.id, blockReason: occ.block.alasan };
      }
      const status = getEffectiveStatus(occ.booking, now);
      return {
        hour,
        status: occ.booking.rutinId
          ? 'member'
          : status === 'lunas' || status === 'selesai'
            ? 'paid'
            : 'wait',
        bookingKode: occ.booking.kode,
        customerName: occ.booking.pemesanNama,
      };
    });
    return { courtId: court.id, courtNama: court.nama, cells };
  });

  const venueBookings = getAllBookings(state, now).filter((b) => b.venueId === venue.id);
  const dayBookings = venueBookings
    .filter((b) => b.tanggal === tanggal && getEffectiveStatus(b, now) !== 'batal')
    .sort((a, b) => getBookingStart(a).getTime() - getBookingStart(b).getTime())
    .map((b) => toRow(venue, b, now));
  const allBookings = venueBookings
    .sort(
      (a, b) =>
        b.tanggal.localeCompare(a.tanggal) ||
        getBookingStart(a).getTime() - getBookingStart(b).getTime(),
    )
    .map((b) => toRow(venue, b, now));

  const totalSlots = activeCourts.length * hours.length;
  return {
    venue,
    tanggal,
    todayStr,
    dates,
    hours,
    rows,
    kpis: {
      bookingsCount: dayBookings.length,
      occupancyPercent: totalSlots > 0 ? Math.round((occupied / totalSlots) * 100) : 0,
      revenueDay: dayBookings
        .filter((b) => b.status === 'lunas' || b.status === 'selesai')
        .reduce((sum, b) => sum + b.total, 0),
      waitingCount: dayBookings.filter((b) => b.status === 'menunggu_bayar').length,
    },
    dayBookings,
    allBookings,
    payouts: getVenuePayouts(state, venue, now),
  };
}

export interface WalkInInput {
  venueId: string;
  courtId: string;
  tanggal: string;
  hours: number[];
  pemesanNama: string;
  pemesanNoWa: string;
  metode: PaymentMethod;
  sudahBayar: boolean;
  bookingRutin: boolean;
}

/** Booking walk-in dari meja pengelola (M-02). Tidak memakai kunci 15 menit. */
export function createWalkIn(
  userId: string,
  input: WalkInInput,
  now: Date = new Date(),
): BookingRecord {
  const state = getDemoState();
  const venue = requireOwnedVenue(state, userId, input.venueId);
  const nama = input.pemesanNama.trim();
  const noWa = input.pemesanNoWa.trim();
  if (nama.length < 2) throw new MitraError('Nama pemesan minimal 2 karakter.');
  if (noWa && !isValidWaNumber(noWa)) {
    throw new MitraError('Nomor WhatsApp tidak valid. Kosongkan bila pemain tidak memberi nomor.');
  }

  let slots;
  try {
    slots = priceSlots(state, venue, input.courtId, input.tanggal, input.hours, now);
  } catch (err) {
    if (err instanceof BookingError) throw new MitraError(err.message);
    throw err;
  }

  const existing = new Set(getAllBookings(state, now).map((b) => b.kode));
  let kode = '';
  for (let i = 0; i < 50 && (!kode || existing.has(kode)); i++) {
    kode = bookingCodeFromSeed(`walkin|${now.getTime()}|${Math.random()}|${i}`);
  }

  const booking: BookingRecord = {
    kode,
    userId: null,
    pemesanNama: nama,
    pemesanNoWa: noWa || '-',
    pemesanEmail: null,
    venueId: venue.id,
    courtId: input.courtId,
    tanggal: input.tanggal,
    slots,
    addons: [],
    status: input.sudahBayar ? 'lunas' : 'menunggu_bayar',
    total: slots.reduce((sum, s) => sum + s.harga, 0),
    dikunciSampai: null,
    sumber: 'walk_in',
    rutinId: input.bookingRutin ? `rutin-${kode}` : null,
    checkedInAt: null,
    metodeBayar: input.metode,
    dibayarPada: input.sudahBayar ? now.toISOString() : null,
    refundPada: null,
    createdAt: now.toISOString(),
    seed: false,
  };
  updateDemoState('bookings', (prev) => [...prev, booking]);
  return booking;
}

/** Menandai walk-in yang belum dibayar sebagai lunas. */
export function markBookingPaid(userId: string, kode: string, now: Date = new Date()): void {
  const state = getDemoState();
  const booking = findBooking(state, kode, now);
  if (!booking) throw new MitraError('Booking tidak ditemukan.');
  requireOwnedVenue(state, userId, booking.venueId);
  if (getEffectiveStatus(booking, now) !== 'menunggu_bayar') return;
  patchBooking(booking.kode, {
    status: 'lunas',
    dikunciSampai: null,
    dibayarPada: now.toISOString(),
    metodeBayar: booking.metodeBayar ?? 'tunai',
  });
}

/** Ambil kode booking dari hasil scan QR (JSON e-tiket) atau ketikan kode. */
export function parseCheckInCode(raw: string): string {
  const text = raw.trim();
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as { kode?: unknown };
      if (typeof parsed.kode === 'string') return parsed.kode.trim().toUpperCase();
    } catch {
      // bukan JSON, pakai apa adanya
    }
  }
  return text.toUpperCase();
}

/** Check-in pemain dengan kode booking atau isi QR e-tiket (M-05). */
export function checkInBooking(
  userId: string,
  venueId: string,
  codeOrQr: string,
  now: Date = new Date(),
): BookingRecord {
  const state = getDemoState();
  const venue = requireOwnedVenue(state, userId, venueId);
  const kode = parseCheckInCode(codeOrQr);
  if (!kode) throw new MitraError('Masukkan kode booking atau isi QR e-tiket.');
  const booking = findBooking(state, kode, now);
  if (!booking || booking.venueId !== venue.id) {
    throw new MitraError(`Kode ${kode} tidak ditemukan di ${venue.nama}.`);
  }
  const status = getEffectiveStatus(booking, now);
  if (status === 'batal') throw new MitraError(`Booking ${kode} sudah dibatalkan.`);
  if (status !== 'lunas' && status !== 'selesai') {
    throw new MitraError(`Booking ${kode} belum lunas.`);
  }
  if (booking.tanggal !== getWibTodayString(now)) {
    throw new MitraError(`E-tiket ${kode} untuk tanggal ${booking.tanggal}, bukan hari ini.`);
  }
  if (booking.checkedInAt) throw new MitraError(`Booking ${kode} sudah check-in sebelumnya.`);
  const checkedInAt = now.toISOString();
  patchBooking(booking.kode, { checkedInAt });
  return { ...booking, checkedInAt };
}

export interface BlockInput {
  venueId: string;
  courtId: string;
  tanggal: string;
  jamMulai: number;
  jamSelesai: number;
  alasan: string;
}

/** Blokir slot untuk perawatan atau acara (M-03). Tidak boleh menimpa booking pemain. */
export function createBlock(
  userId: string,
  input: BlockInput,
  now: Date = new Date(),
): SlotBlockRecord {
  const state = getDemoState();
  const venue = requireOwnedVenue(state, userId, input.venueId);
  const alasan = input.alasan.trim();
  if (!alasan) throw new MitraError('Isi alasan blokir.');
  if (input.jamSelesai <= input.jamMulai) {
    throw new MitraError('Jam selesai harus setelah jam mulai.');
  }
  if (!venue.courts.some((c) => c.id === input.courtId)) {
    throw new MitraError('Lapangan tidak ditemukan.');
  }
  const occupancy = getSlotOccupancy(state, venue, input.tanggal, now).get(input.courtId);
  for (let jam = input.jamMulai; jam < input.jamSelesai; jam++) {
    const occ = occupancy?.get(jam);
    if (occ?.kind === 'booking') {
      throw new MitraError(
        `Jam ${formatJam(jam)} sudah dibooking ${occ.booking.pemesanNama} (${occ.booking.kode}).`,
      );
    }
    if (occ?.kind === 'block') throw new MitraError(`Jam ${formatJam(jam)} sudah diblokir.`);
  }

  const block: SlotBlockRecord = {
    id: `blok-${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    venueId: venue.id,
    courtId: input.courtId,
    tanggal: input.tanggal,
    jamMulai: input.jamMulai,
    jamSelesai: input.jamSelesai,
    alasan,
    createdAt: now.toISOString(),
  };
  updateDemoState('blocks', (prev) => [...prev, block]);
  return block;
}

export function removeBlock(userId: string, blockId: string): void {
  const state = getDemoState();
  const block = state.blocks.find((b) => b.id === blockId);
  if (!block) return;
  requireOwnedVenue(state, userId, block.venueId);
  updateDemoState('blocks', (prev) => prev.filter((b) => b.id !== blockId));
}

function patchVenue(venueId: string, patch: Partial<VenueRecord>): void {
  updateDemoState('venueOverrides', (prev) => ({
    ...prev,
    [venueId]: { ...prev[venueId], ...patch },
  }));
}

export interface CourtInput {
  courtId?: string | null;
  nama: string;
  permukaan: CourtSurface;
  indoor: boolean;
  lampu: boolean;
  aktif: boolean;
  offPeak: number;
  prime: number;
}

const MIN_PRICE = 10_000;
const MAX_PRICE = 1_000_000;

/** Tambah atau ubah lapangan beserta tarifnya (M-04). */
export function saveCourt(userId: string, venueId: string, input: CourtInput): CourtRecord {
  const state = getDemoState();
  const venue = requireOwnedVenue(state, userId, venueId);
  const nama = input.nama.trim();
  if (nama.length < 2) throw new MitraError('Nama lapangan minimal 2 karakter.');
  for (const price of [input.offPeak, input.prime]) {
    if (!Number.isFinite(price) || price < MIN_PRICE || price > MAX_PRICE) {
      throw new MitraError('Tarif per jam harus antara Rp 10.000 dan Rp 1.000.000.');
    }
  }
  if (input.prime < input.offPeak) {
    throw new MitraError('Tarif prime time tidak boleh lebih murah dari off-peak.');
  }
  const activeCount = venue.courts.filter((c) => c.aktif && c.id !== input.courtId).length;
  if (!input.aktif && activeCount === 0) {
    throw new MitraError('Minimal satu lapangan harus aktif.');
  }

  const existingIds = new Set(venue.courts.map((c) => c.id));
  let id = input.courtId ?? '';
  if (!id || !existingIds.has(id)) {
    let n = venue.courts.length + 1;
    while (existingIds.has(`${venue.id}-court-${n}`)) n++;
    id = `${venue.id}-court-${n}`;
  }

  const court: CourtRecord = {
    id,
    nama,
    permukaan: input.permukaan,
    indoor: input.indoor,
    lampu: input.lampu,
    aktif: input.aktif,
    priceRules: buildStandardPriceRules(
      Math.round(input.offPeak),
      Math.round(input.prime),
      venue.jamBuka ?? 6,
      venue.jamTutup ?? 22,
    ),
  };
  const courts = existingIds.has(id)
    ? venue.courts.map((c) => (c.id === id ? court : c))
    : [...venue.courts, court];
  patchVenue(venue.id, { courts });
  return court;
}

export interface VenueProfileInput {
  alamat: string;
  jamBuka: number;
  jamTutup: number;
  jamLampu: string;
  parkirMobil: number;
  parkirMotor: number;
  parkirCatatan: string;
  aturan: string[];
  kebijakanRefund: string;
  batasRescheduleJam: number;
  facilities: string[];
}

/** Ubah profil venue (M-06). Jam operasional baru ikut menggeser aturan tarif lapangan. */
export function saveVenueProfile(userId: string, venueId: string, input: VenueProfileInput): void {
  const state = getDemoState();
  const venue = requireOwnedVenue(state, userId, venueId);
  const alamat = input.alamat.trim();
  if (alamat.length < 5) throw new MitraError('Alamat minimal 5 karakter.');
  const { jamBuka, jamTutup } = input;
  if (!Number.isInteger(jamBuka) || !Number.isInteger(jamTutup) || jamBuka < 0 || jamTutup > 24) {
    throw new MitraError('Jam operasional tidak valid.');
  }
  if (jamTutup - jamBuka < 2) throw new MitraError('Venue harus buka minimal 2 jam.');
  if (input.parkirMobil < 0 || input.parkirMotor < 0) {
    throw new MitraError('Kapasitas parkir tidak boleh negatif.');
  }
  if (input.batasRescheduleJam < 0 || input.batasRescheduleJam > 168) {
    throw new MitraError('Batas reschedule harus 0–168 jam.');
  }

  const hoursChanged = jamBuka !== venue.jamBuka || jamTutup !== venue.jamTutup;
  const courts = hoursChanged
    ? venue.courts.map((court) => {
        const { offPeak, prime } = summarizeCourtPrices(court.priceRules);
        return { ...court, priceRules: buildStandardPriceRules(offPeak, prime, jamBuka, jamTutup) };
      })
    : venue.courts;

  patchVenue(venue.id, {
    alamat,
    jamBuka,
    jamTutup,
    jamLampu: input.jamLampu.trim() || null,
    parkirMobil: Math.floor(input.parkirMobil),
    parkirMotor: Math.floor(input.parkirMotor),
    parkirCatatan: input.parkirCatatan.trim() || null,
    aturan: input.aturan.map((line) => line.trim()).filter(Boolean),
    kebijakanRefund: input.kebijakanRefund.trim() || null,
    batasRescheduleJam: Math.floor(input.batasRescheduleJam),
    facilities: Array.from(new Set(input.facilities)),
    courts,
  });
}

/**
 * Batas ukuran satu foto setelah dikompres di browser. localStorage umumnya hanya muat
 * sekitar 5 MB untuk seluruh data demo, jadi satu foto dibatasi 300 KB.
 */
export const MAX_PHOTO_BYTES = 300 * 1024;

/** Ukuran berkas asli (byte) dari data URL base64. Mengembalikan null bila formatnya salah. */
export function dataUrlByteSize(dataUrl: string): number | null {
  const match = /^data:image\/[\w.+-]+;base64,([A-Za-z0-9+/]*={0,2})$/.exec(dataUrl);
  if (!match) return null;
  const base64 = match[1]!;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

/** Tambah foto venue. Foto disimpan sebagai data URL di browser (mode demo). */
export function addVenuePhoto(
  userId: string,
  venueId: string,
  input: { kategori: PhotoCategory; alt: string; dataUrl: string },
): void {
  const state = getDemoState();
  const venue = requireOwnedVenue(state, userId, venueId);
  const size = dataUrlByteSize(input.dataUrl);
  if (size === null || size === 0) throw new MitraError('File harus berupa gambar.');
  if (size > MAX_PHOTO_BYTES) {
    throw new MitraError(
      `Foto ${Math.ceil(size / 1024)} KB setelah dikompres, batasnya ${MAX_PHOTO_BYTES / 1024} KB. Pakai foto yang lebih kecil atau potong dulu.`,
    );
  }
  const photo = {
    id: `foto-${Date.now().toString(36)}`,
    url: input.dataUrl,
    alt: input.alt.trim() || `Foto ${venue.nama}`,
    kategori: input.kategori,
  };
  patchVenue(venue.id, { photos: [...venue.photos, photo] });
}

export function removeVenuePhoto(userId: string, venueId: string, photoId: string): void {
  const state = getDemoState();
  const venue = requireOwnedVenue(state, userId, venueId);
  patchVenue(venue.id, { photos: venue.photos.filter((p) => p.id !== photoId) });
}

/** Ajukan pencairan satu periode: status menunggu → diproses (simulasi). */
export function requestPayout(userId: string, venueId: string, payoutId: string): void {
  const state = getDemoState();
  requireOwnedVenue(state, userId, venueId);
  if (!payoutId.startsWith(`${venueId}|`)) throw new MitraError('Periode pencairan tidak valid.');
  const current = state.payoutUpdates[payoutId] ?? 'menunggu';
  if (current !== 'menunggu') throw new MitraError('Pencairan periode ini sudah diajukan.');
  updateDemoState('payoutUpdates', (prev) => ({ ...prev, [payoutId]: 'diproses' }));
}

export function setPayoutStatus(payoutId: string, status: PayoutStatus): void {
  updateDemoState('payoutUpdates', (prev) => ({ ...prev, [payoutId]: status }));
}

export function payoutStatusLabel(status: PayoutStatus): string {
  return status === 'menunggu'
    ? 'Belum diajukan'
    : status === 'diproses'
      ? 'Diproses'
      : 'Dicairkan';
}
