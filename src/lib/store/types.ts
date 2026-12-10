/**
 * Tipe domain mode prototipe (PRD §1.1). Bentuknya mengikuti model data PRD §8
 * supaya backend sungguhan bisa dipasang nanti tanpa mengubah komponen.
 */

export type VenueStatus = 'mitra' | 'info_saja' | 'instansi' | 'draf';
export type CourtSurface = 'hard_court' | 'clay' | 'rumput_sintetis';
export type DayType = 'weekday' | 'weekend';
export type PhotoCategory = 'lapangan' | 'parkir' | 'ruang_ganti' | 'lainnya';
export type UserRole = 'pemain' | 'mitra' | 'admin';
export type BookingStatus = 'dikunci' | 'menunggu_bayar' | 'lunas' | 'batal' | 'selesai';
export type BookingSource = 'online' | 'walk_in';
export type PaymentMethod = 'qris' | 'ewallet' | 'va' | 'tunai';
export type PayoutStatus = 'menunggu' | 'diproses' | 'dicairkan';
export type VenueFeeModel = 'komisi' | 'langganan' | 'gratis_awal';

export interface PriceRuleRecord {
  hari: DayType;
  jamMulai: number;
  jamSelesai: number;
  hargaPerJam: number;
  isPrimeTime: boolean;
}

export interface CourtRecord {
  id: string;
  nama: string;
  permukaan: CourtSurface | null;
  indoor: boolean;
  lampu: boolean;
  aktif: boolean;
  priceRules: PriceRuleRecord[];
}

export interface PhotoRecord {
  id: string;
  url: string;
  alt: string;
  kategori: PhotoCategory;
  /** Kredit untuk foto yang diambil dari halaman publik pihak lain (disimpan lokal). */
  sumber?: PhotoSource;
}

export interface PhotoSource {
  /** Nama situs singkat, mis. "Trip.com". */
  nama: string;
  /** Halaman asal foto. */
  url: string;
}

export interface AddonRecord {
  id: string;
  nama: string;
  harga: number;
  satuan: string | null;
  aktif: boolean;
}

export interface VenueRecord {
  id: string;
  slug: string;
  nama: string;
  kecamatan: string;
  alamat: string;
  kodePos: string | null;
  lat: number;
  lng: number;
  googlePlaceId: string | null;
  jamBuka: number | null;
  jamTutup: number | null;
  jamLampu: string | null;
  parkirMobil: number;
  parkirMotor: number;
  parkirCatatan: string | null;
  aturan: string[];
  catatan: string | null;
  ringkasanLapangan: string | null;
  /** Selalu contoh (08xx-xxxx-xxxx), nomor asli venue tidak ditampilkan. */
  kontakResmi: string | null;
  status: VenueStatus;
  prioritasKemitraan: number | null;
  terverifikasi: boolean;
  bisaBooking: boolean;
  unggulan: boolean;
  urutanUnggulan: number | null;
  batasRescheduleJam: number;
  kebijakanRefund: string | null;
  skemaBiaya: VenueFeeModel;
  komisiPersen: number;
  biayaLanggananBulanan: number;
  ownerId: string | null;
  /** Harga/jadwal belum dikonfirmasi pengelola: tampilkan label "Data contoh". */
  dataContoh: boolean;
  facilities: string[];
  photos: PhotoRecord[];
  courts: CourtRecord[];
  addons: AddonRecord[];
}

export interface FacilityRecord {
  slug: string;
  nama: string;
}

export interface UserRecord {
  id: string;
  nama: string;
  /** Nama untuk masuk (huruf kecil, angka, titik, garis bawah), unik di semua akun. */
  username: string;
  email: string;
  noWa: string | null;
  /** Mode demo: disimpan apa adanya di browser, bukan untuk data sungguhan. */
  password: string;
  peran: UserRole;
}

export interface BookingSlotRecord {
  jam: number;
  harga: number;
  isPrimeTime: boolean;
}

export interface BookingAddonRecord {
  addonId: string;
  nama: string;
  qty: number;
  hargaSatuan: number;
}

export interface BookingRecord {
  kode: string;
  userId: string | null;
  pemesanNama: string;
  pemesanNoWa: string;
  pemesanEmail: string | null;
  venueId: string;
  courtId: string;
  tanggal: string;
  slots: BookingSlotRecord[];
  addons: BookingAddonRecord[];
  status: BookingStatus;
  total: number;
  /** ISO timestamp batas kunci slot 15 menit. */
  dikunciSampai: string | null;
  sumber: BookingSource;
  rutinId: string | null;
  checkedInAt: string | null;
  metodeBayar: PaymentMethod | null;
  dibayarPada: string | null;
  refundPada: string | null;
  createdAt: string;
  /** Booking contoh bawaan, bukan buatan pengguna. */
  seed: boolean;
}

export interface SlotBlockRecord {
  id: string;
  venueId: string;
  courtId: string;
  tanggal: string;
  jamMulai: number;
  jamSelesai: number;
  alasan: string;
  createdAt: string;
}

export interface VenueApplicationRecord {
  id: string;
  namaPemilik: string;
  noWa: string;
  email: string;
  namaVenue: string;
  kecamatan: string;
  alamat: string;
  jumlahLapangan: number;
  pengelolaResmi: boolean;
  status: 'menunggu' | 'disetujui' | 'ditolak';
  venueId: string | null;
  createdAt: string;
}

export interface SessionRecord {
  userId: string;
  createdAt: string;
}

/** Semua perubahan pengguna yang disimpan di localStorage (kunci `lptennis:*`). */
export interface DemoState {
  venueOverrides: Record<string, Partial<VenueRecord>>;
  extraVenues: VenueRecord[];
  bookings: BookingRecord[];
  bookingUpdates: Record<string, Partial<BookingRecord>>;
  blocks: SlotBlockRecord[];
  users: UserRecord[];
  session: SessionRecord | null;
  applications: VenueApplicationRecord[];
  payoutUpdates: Record<string, PayoutStatus>;
}
