import {
  CourtSurface,
  DayType,
  PhotoCategory,
  PrismaClient,
  UserRole,
  VenueFeeModel,
  VenueStatus,
} from '@prisma/client';
import { hashPassword } from '../src/lib/password';
import { getWibTodayString, wibDateStringToDbDate } from '../src/lib/timezone';

const prisma = new PrismaClient();

const FACILITIES = [
  { slug: 'parkir-mobil', nama: 'Parkir Mobil' },
  { slug: 'parkir-motor', nama: 'Parkir Motor' },
  { slug: 'toilet-ruang-ganti', nama: 'Toilet & Ruang Ganti' },
  { slug: 'shower', nama: 'Shower' },
  { slug: 'musala', nama: 'Musala' },
  { slug: 'kantin', nama: 'Kantin' },
  { slug: 'sewa-raket', nama: 'Sewa Raket & Bola' },
  { slug: 'lampu-malam', nama: 'Lampu Malam' },
  { slug: 'kursi-tunggu', nama: 'Kursi Tunggu' },
  { slug: 'pelatih', nama: 'Pelatih' },
] as const;

interface SeedVenueInput {
  slug: string;
  nama: string;
  kecamatan: string;
  alamat: string;
  lat: number;
  lng: number;
  jamBuka: number;
  jamTutup: number;
  jamLampu: string;
  parkirMobil: number;
  parkirMotor: number;
  parkirCatatan: string;
  aturan: string;
  kontakResmi: string;
  status: VenueStatus;
  terverifikasi: boolean;
  unggulan: boolean;
  urutanUnggulan: number | null;
  batasRescheduleJam: number;
  kebijakanRefund: string;
  skemaBiaya: VenueFeeModel;
  komisiPersen: number;
  ownerEmail: string | null;
  facilitySlugs: string[];
  courts: Array<{
    nama: string;
    permukaan: CourtSurface;
    indoor: boolean;
    lampu: boolean;
    offPeakPrice: number;
    primePrice: number;
  }>;
  photos: Array<{
    url: string;
    alt: string;
    kategori: PhotoCategory;
    urutan: number;
  }>;
}

const VENUE_SEEDS: SeedVenueInput[] = [
  {
    slug: 'venue-a',
    nama: '[Venue A]',
    kecamatan: 'Banyumanik',
    alamat: 'Jl. Setiabudi No. [XX], Banyumanik, Kota Semarang',
    lat: -7.0642,
    lng: 110.4136,
    jamBuka: 6,
    jamTutup: 22,
    jamLampu: '17.30',
    parkirMobil: 16,
    parkirMotor: 40,
    parkirCatatan: 'Parkir gratis di halaman depan venue.',
    aturan:
      'Wajib mengenakan sepatu tenis non-marking.\nDatang 10 menit sebelum jadwal untuk scan QR.\nReschedule maksimal 24 jam sebelum jam main.',
    kontakResmi: '628110000001',
    status: VenueStatus.mitra,
    terverifikasi: true,
    unggulan: true,
    urutanUnggulan: 1,
    batasRescheduleJam: 24,
    kebijakanRefund: 'Refund 100% jika dibatalkan minimal 24 jam sebelum jadwal main.',
    skemaBiaya: VenueFeeModel.komisi,
    komisiPersen: 10,
    ownerEmail: 'mitra@lptennis.id',
    facilitySlugs: [
      'parkir-mobil',
      'parkir-motor',
      'shower',
      'lampu-malam',
      'toilet-ruang-ganti',
      'kantin',
      'kursi-tunggu',
    ],
    courts: [
      {
        nama: 'Lapangan 1 · Hard Court Outdoor',
        permukaan: CourtSurface.hard_court,
        indoor: false,
        lampu: true,
        offPeakPrice: 110000,
        primePrice: 150000,
      },
      {
        nama: 'Lapangan 2 · Hard Court Outdoor',
        permukaan: CourtSurface.hard_court,
        indoor: false,
        lampu: true,
        offPeakPrice: 110000,
        primePrice: 150000,
      },
      {
        nama: 'Lapangan 3 · Hard Court Indoor',
        permukaan: CourtSurface.hard_court,
        indoor: true,
        lampu: true,
        offPeakPrice: 145000,
        primePrice: 185000,
      },
    ],
    photos: [
      {
        url: '/placeholders/court-hard.svg',
        alt: 'Lapangan hard court outdoor di [Venue A] Banyumanik',
        kategori: PhotoCategory.lapangan,
        urutan: 1,
      },
      {
        url: '/placeholders/court-indoor.svg',
        alt: 'Lapangan indoor di [Venue A] Banyumanik',
        kategori: PhotoCategory.lapangan,
        urutan: 2,
      },
      {
        url: '/placeholders/parking.svg',
        alt: 'Area parkir mobil dan motor di [Venue A]',
        kategori: PhotoCategory.parkir,
        urutan: 3,
      },
      {
        url: '/placeholders/locker.svg',
        alt: 'Ruang ganti dan loker di [Venue A]',
        kategori: PhotoCategory.ruang_ganti,
        urutan: 4,
      },
      {
        url: '/placeholders/court-hard.svg',
        alt: 'Tampak samping lapangan utama [Venue A]',
        kategori: PhotoCategory.lainnya,
        urutan: 5,
      },
    ],
  },
  {
    slug: 'venue-b',
    nama: '[Venue B]',
    kecamatan: 'Candisari',
    alamat: 'Jl. Sisingamangaraja No. [XX], Candisari, Kota Semarang',
    lat: -7.0155,
    lng: 110.4224,
    jamBuka: 6,
    jamTutup: 22,
    jamLampu: '06.00 (indoor)',
    parkirMobil: 24,
    parkirMotor: 50,
    parkirCatatan: 'Parkir gedung dan halaman samping gratis untuk pemain.',
    aturan:
      'Dilarang membawa makanan berkuah ke area lapangan.\nSepatu olahraga beralas karet bersih.\nReschedule maksimal 24 jam sebelumnya.',
    kontakResmi: '628110000002',
    status: VenueStatus.mitra,
    terverifikasi: true,
    unggulan: true,
    urutanUnggulan: 2,
    batasRescheduleJam: 24,
    kebijakanRefund: 'Refund 80% untuk pembatalan H-1; hangus jika kurang dari 12 jam.',
    skemaBiaya: VenueFeeModel.komisi,
    komisiPersen: 10,
    ownerEmail: 'mitra@lptennis.id',
    facilitySlugs: [
      'parkir-mobil',
      'parkir-motor',
      'toilet-ruang-ganti',
      'shower',
      'musala',
      'kantin',
      'sewa-raket',
      'lampu-malam',
    ],
    courts: [
      {
        nama: 'Court Indoor A',
        permukaan: CourtSurface.hard_court,
        indoor: true,
        lampu: true,
        offPeakPrice: 150000,
        primePrice: 195000,
      },
      {
        nama: 'Court Indoor B',
        permukaan: CourtSurface.hard_court,
        indoor: true,
        lampu: true,
        offPeakPrice: 150000,
        primePrice: 195000,
      },
    ],
    photos: [
      {
        url: '/placeholders/court-indoor.svg',
        alt: 'Lapangan tenis indoor berkanopi di [Venue B] Candisari',
        kategori: PhotoCategory.lapangan,
        urutan: 1,
      },
      {
        url: '/placeholders/parking.svg',
        alt: 'Area parkir gedung di [Venue B] Candisari',
        kategori: PhotoCategory.parkir,
        urutan: 2,
      },
      {
        url: '/placeholders/locker.svg',
        alt: 'Ruang bilas dan ganti di [Venue B]',
        kategori: PhotoCategory.ruang_ganti,
        urutan: 3,
      },
      {
        url: '/placeholders/court-hard.svg',
        alt: 'Lapangan B di [Venue B]',
        kategori: PhotoCategory.lapangan,
        urutan: 4,
      },
      {
        url: '/placeholders/court-indoor.svg',
        alt: 'Pencahayaan malam di [Venue B]',
        kategori: PhotoCategory.lainnya,
        urutan: 5,
      },
    ],
  },
  {
    slug: 'venue-c',
    nama: '[Venue C]',
    kecamatan: 'Gajahmungkur',
    alamat: 'Jl. Papandayan No. [XX], Gajahmungkur, Kota Semarang',
    lat: -7.0079,
    lng: 110.4052,
    jamBuka: 6,
    jamTutup: 21,
    jamLampu: '17.30',
    parkirMobil: 12,
    parkirMotor: 30,
    parkirCatatan: 'Tarif parkir flat Rp 3.000 motor / Rp 5.000 mobil.',
    aturan:
      'Gunakan sepatu khusus lapangan tanah liat / flat sole.\nTunjukkan kode QR booking di meja resepsionis.\nReschedule paling lambat 12 jam sebelum jam main.',
    kontakResmi: '628110000003',
    status: VenueStatus.mitra,
    terverifikasi: true,
    unggulan: true,
    urutanUnggulan: 3,
    batasRescheduleJam: 12,
    kebijakanRefund: 'Bisa pindah jadwal sekali tanpa biaya hingga 12 jam sebelum main.',
    skemaBiaya: VenueFeeModel.komisi,
    komisiPersen: 10,
    ownerEmail: 'mitra@lptennis.id',
    facilitySlugs: [
      'parkir-mobil',
      'parkir-motor',
      'toilet-ruang-ganti',
      'lampu-malam',
      'kursi-tunggu',
      'pelatih',
    ],
    courts: [
      {
        nama: 'Clay Court 1',
        permukaan: CourtSurface.clay,
        indoor: false,
        lampu: true,
        offPeakPrice: 125000,
        primePrice: 165000,
      },
      {
        nama: 'Clay Court 2',
        permukaan: CourtSurface.clay,
        indoor: false,
        lampu: true,
        offPeakPrice: 125000,
        primePrice: 165000,
      },
      {
        nama: 'Hard Court 3',
        permukaan: CourtSurface.hard_court,
        indoor: false,
        lampu: true,
        offPeakPrice: 105000,
        primePrice: 140000,
      },
    ],
    photos: [
      {
        url: '/placeholders/court-clay.svg',
        alt: 'Lapangan tanah liat clay di [Venue C] Gajahmungkur',
        kategori: PhotoCategory.lapangan,
        urutan: 1,
      },
      {
        url: '/placeholders/court-hard.svg',
        alt: 'Lapangan hard court outdoor di [Venue C]',
        kategori: PhotoCategory.lapangan,
        urutan: 2,
      },
      {
        url: '/placeholders/parking.svg',
        alt: 'Area parkir di [Venue C]',
        kategori: PhotoCategory.parkir,
        urutan: 3,
      },
      {
        url: '/placeholders/locker.svg',
        alt: 'Ruang ganti pemain di [Venue C]',
        kategori: PhotoCategory.ruang_ganti,
        urutan: 4,
      },
      {
        url: '/placeholders/court-clay.svg',
        alt: 'Area garis baseline clay di [Venue C]',
        kategori: PhotoCategory.lainnya,
        urutan: 5,
      },
    ],
  },
  {
    slug: 'venue-d',
    nama: '[Venue D]',
    kecamatan: 'Gayamsari',
    alamat: 'Jl. Majapahit No. [XX], Gayamsari, Kota Semarang',
    lat: -6.9998,
    lng: 110.4535,
    jamBuka: 6,
    jamTutup: 22,
    jamLampu: '17.30',
    parkirMobil: 18,
    parkirMotor: 45,
    parkirCatatan: 'Parkir luas dan teduh gratis.',
    aturan:
      'Sepatu tenis wajib bersih dari lumpur.\nCheck-in dengan QR maksimal 15 menit setelah jam mulai.\nReschedule maksimal 24 jam sebelumnya.',
    kontakResmi: '628110000004',
    status: VenueStatus.mitra,
    terverifikasi: true,
    unggulan: true,
    urutanUnggulan: 4,
    batasRescheduleJam: 24,
    kebijakanRefund: 'Refund 100% jika hujan deras menghentikan lapangan outdoor.',
    skemaBiaya: VenueFeeModel.komisi,
    komisiPersen: 8,
    ownerEmail: 'mitra-timur@lptennis.id',
    facilitySlugs: [
      'parkir-mobil',
      'parkir-motor',
      'toilet-ruang-ganti',
      'shower',
      'musala',
      'sewa-raket',
      'lampu-malam',
      'pelatih',
    ],
    courts: [
      {
        nama: 'Grass Synthetic 1',
        permukaan: CourtSurface.rumput_sintetis,
        indoor: false,
        lampu: true,
        offPeakPrice: 115000,
        primePrice: 155000,
      },
      {
        nama: 'Grass Synthetic 2',
        permukaan: CourtSurface.rumput_sintetis,
        indoor: false,
        lampu: true,
        offPeakPrice: 115000,
        primePrice: 155000,
      },
      {
        nama: 'Indoor Center Court',
        permukaan: CourtSurface.hard_court,
        indoor: true,
        lampu: true,
        offPeakPrice: 160000,
        primePrice: 200000,
      },
    ],
    photos: [
      {
        url: '/placeholders/court-grass.svg',
        alt: 'Lapangan rumput sintetis di [Venue D] Gayamsari',
        kategori: PhotoCategory.lapangan,
        urutan: 1,
      },
      {
        url: '/placeholders/court-indoor.svg',
        alt: 'Lapangan indoor di [Venue D] Gayamsari',
        kategori: PhotoCategory.lapangan,
        urutan: 2,
      },
      {
        url: '/placeholders/parking.svg',
        alt: 'Parkir mobil dan motor di [Venue D]',
        kategori: PhotoCategory.parkir,
        urutan: 3,
      },
      {
        url: '/placeholders/locker.svg',
        alt: 'Ruang ganti dan shower di [Venue D]',
        kategori: PhotoCategory.ruang_ganti,
        urutan: 4,
      },
      {
        url: '/placeholders/court-grass.svg',
        alt: 'Area tunggu pemain di [Venue D]',
        kategori: PhotoCategory.lainnya,
        urutan: 5,
      },
    ],
  },
  {
    slug: 'venue-e',
    nama: '[Venue E]',
    kecamatan: 'Tembalang',
    alamat: 'Jl. Prof. H. Soedarto No. [XX], Tembalang, Kota Semarang',
    lat: -7.0518,
    lng: 110.4408,
    jamBuka: 6,
    jamTutup: 21,
    jamLampu: '17.30',
    parkirMobil: 10,
    parkirMotor: 35,
    parkirCatatan: 'Gratis parkir motor dan mobil di dalam kompleks.',
    aturan:
      'Harap menjaga ketertiban area perumahan sekitar.\nLampu dimatikan tepat pukul 21.00 WIB.\nReschedule maksimal 24 jam sebelum jadwal.',
    kontakResmi: '628110000005',
    status: VenueStatus.mitra,
    terverifikasi: true,
    unggulan: true,
    urutanUnggulan: 5,
    batasRescheduleJam: 24,
    kebijakanRefund: 'Dana kembali penuh jika batal minimal 24 jam sebelumnya.',
    skemaBiaya: VenueFeeModel.gratis_awal,
    komisiPersen: 0,
    ownerEmail: 'mitra-timur@lptennis.id',
    facilitySlugs: [
      'parkir-mobil',
      'parkir-motor',
      'toilet-ruang-ganti',
      'musala',
      'kantin',
      'lampu-malam',
      'kursi-tunggu',
    ],
    courts: [
      {
        nama: 'Lapangan Utama A',
        permukaan: CourtSurface.hard_court,
        indoor: false,
        lampu: true,
        offPeakPrice: 95000,
        primePrice: 130000,
      },
      {
        nama: 'Lapangan Utama B',
        permukaan: CourtSurface.hard_court,
        indoor: false,
        lampu: true,
        offPeakPrice: 95000,
        primePrice: 130000,
      },
    ],
    photos: [
      {
        url: '/placeholders/court-hard.svg',
        alt: 'Lapangan hard court di [Venue E] Tembalang',
        kategori: PhotoCategory.lapangan,
        urutan: 1,
      },
      {
        url: '/placeholders/parking.svg',
        alt: 'Area parkir motor dan mobil di [Venue E]',
        kategori: PhotoCategory.parkir,
        urutan: 2,
      },
      {
        url: '/placeholders/locker.svg',
        alt: 'Toilet dan ruang ganti di [Venue E]',
        kategori: PhotoCategory.ruang_ganti,
        urutan: 3,
      },
      {
        url: '/placeholders/court-hard.svg',
        alt: 'Lapangan B di [Venue E] Tembalang',
        kategori: PhotoCategory.lapangan,
        urutan: 4,
      },
      {
        url: '/placeholders/court-hard.svg',
        alt: 'Pencahayaan malam di [Venue E]',
        kategori: PhotoCategory.lainnya,
        urutan: 5,
      },
    ],
  },
  {
    slug: 'venue-f',
    nama: '[Venue F]',
    kecamatan: 'Semarang Barat',
    alamat: 'Jl. Pamularsih No. [XX], Semarang Barat, Kota Semarang',
    lat: -6.9935,
    lng: 110.3914,
    jamBuka: 7,
    jamTutup: 22,
    jamLampu: '07.00 (indoor)',
    parkirMobil: 14,
    parkirMotor: 30,
    parkirCatatan: 'Parkir depan pintu utama GOR.',
    aturan:
      'Wajib sepatu tenis bersih.\nTidak merokok di dalam area gedung indoor.\nReschedule maksimal 24 jam sebelumnya.',
    kontakResmi: '628110000006',
    status: VenueStatus.mitra,
    terverifikasi: true,
    unggulan: false,
    urutanUnggulan: null,
    batasRescheduleJam: 24,
    kebijakanRefund: 'Reschedule atau refund penuh maksimal 24 jam sebelum jadwal.',
    skemaBiaya: VenueFeeModel.komisi,
    komisiPersen: 10,
    ownerEmail: 'mitra-timur@lptennis.id',
    facilitySlugs: [
      'parkir-mobil',
      'parkir-motor',
      'toilet-ruang-ganti',
      'shower',
      'sewa-raket',
      'lampu-malam',
    ],
    courts: [
      {
        nama: 'Indoor 1',
        permukaan: CourtSurface.hard_court,
        indoor: true,
        lampu: true,
        offPeakPrice: 135000,
        primePrice: 175000,
      },
      {
        nama: 'Indoor 2',
        permukaan: CourtSurface.hard_court,
        indoor: true,
        lampu: true,
        offPeakPrice: 135000,
        primePrice: 175000,
      },
    ],
    photos: [
      {
        url: '/placeholders/court-indoor.svg',
        alt: 'Lapangan tenis indoor di [Venue F] Semarang Barat',
        kategori: PhotoCategory.lapangan,
        urutan: 1,
      },
      {
        url: '/placeholders/parking.svg',
        alt: 'Area parkir di [Venue F]',
        kategori: PhotoCategory.parkir,
        urutan: 2,
      },
      {
        url: '/placeholders/locker.svg',
        alt: 'Ruang ganti di [Venue F]',
        kategori: PhotoCategory.ruang_ganti,
        urutan: 3,
      },
      {
        url: '/placeholders/court-indoor.svg',
        alt: 'Lapangan indoor 2 di [Venue F]',
        kategori: PhotoCategory.lapangan,
        urutan: 4,
      },
      {
        url: '/placeholders/court-indoor.svg',
        alt: 'Area tribun penonton di [Venue F]',
        kategori: PhotoCategory.lainnya,
        urutan: 5,
      },
    ],
  },
];

const INFO_SAJA_SEEDS = [
  {
    slug: 'info-lapangan-gajahmungkur',
    nama: 'Lapangan Tenis Gajahmungkur (Info)',
    kecamatan: 'Gajahmungkur',
    alamat: 'Kawasan Gajahmungkur, Kota Semarang (data awal belum terverifikasi)',
    lat: -7.0091,
    lng: 110.4092,
    kontakResmi: null,
  },
  {
    slug: 'info-lapangan-tambora',
    nama: 'Lapangan Tenis Tambora (Info)',
    kecamatan: 'Candisari',
    alamat: 'Jl. Tambora, Candisari, Kota Semarang (data awal belum terverifikasi)',
    lat: -7.0112,
    lng: 110.4184,
    kontakResmi: null,
  },
];

async function main() {
  console.log('Memulai seed database LP Tennis...');

  // 1. Seed users (kata sandi dev default: lptennis123)
  const devPasswordHash = hashPassword('lptennis123');

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@lptennis.id' },
    update: { nama: 'Admin LP Tennis', peran: UserRole.admin, passwordHash: devPasswordHash },
    create: {
      nama: 'Admin LP Tennis',
      email: 'admin@lptennis.id',
      noWa: '628110000099',
      passwordHash: devPasswordHash,
      peran: UserRole.admin,
    },
  });

  const mitra1 = await prisma.user.upsert({
    where: { email: 'mitra@lptennis.id' },
    update: {
      nama: 'Pengelola Mitra Selatan',
      peran: UserRole.mitra,
      passwordHash: devPasswordHash,
    },
    create: {
      nama: 'Pengelola Mitra Selatan',
      email: 'mitra@lptennis.id',
      noWa: '628110000010',
      passwordHash: devPasswordHash,
      peran: UserRole.mitra,
    },
  });

  const mitra2 = await prisma.user.upsert({
    where: { email: 'mitra-timur@lptennis.id' },
    update: {
      nama: 'Pengelola Mitra Timur & Barat',
      peran: UserRole.mitra,
      passwordHash: devPasswordHash,
    },
    create: {
      nama: 'Pengelola Mitra Timur & Barat',
      email: 'mitra-timur@lptennis.id',
      noWa: '628110000020',
      passwordHash: devPasswordHash,
      peran: UserRole.mitra,
    },
  });

  const pemainUser = await prisma.user.upsert({
    where: { email: 'pemain@lptennis.id' },
    update: { nama: 'Raka Pratama', peran: UserRole.pemain, passwordHash: devPasswordHash },
    create: {
      nama: 'Raka Pratama',
      email: 'pemain@lptennis.id',
      noWa: '6281234567890',
      passwordHash: devPasswordHash,
      peran: UserRole.pemain,
    },
  });

  const ownerMap = new Map<string, string>([
    ['mitra@lptennis.id', mitra1.id],
    ['mitra-timur@lptennis.id', mitra2.id],
    ['admin@lptennis.id', adminUser.id],
  ]);

  // 2. Seed facilities
  const facilityMap = new Map<string, string>();
  for (const fac of FACILITIES) {
    const record = await prisma.facility.upsert({
      where: { slug: fac.slug },
      update: { nama: fac.nama },
      create: { slug: fac.slug, nama: fac.nama },
    });
    facilityMap.set(fac.slug, record.id);
  }

  // 3. Seed 6 active fictional venues ([Venue A] - [Venue F])
  const todayStr = getWibTodayString();
  const todayDbDate = wibDateStringToDbDate(todayStr);

  for (const v of VENUE_SEEDS) {
    const ownerId = v.ownerEmail ? (ownerMap.get(v.ownerEmail) ?? null) : null;

    const venue = await prisma.venue.upsert({
      where: { slug: v.slug },
      update: {
        nama: v.nama,
        kecamatan: v.kecamatan,
        alamat: v.alamat,
        lat: v.lat,
        lng: v.lng,
        jamBuka: v.jamBuka,
        jamTutup: v.jamTutup,
        jamLampu: v.jamLampu,
        parkirMobil: v.parkirMobil,
        parkirMotor: v.parkirMotor,
        parkirCatatan: v.parkirCatatan,
        aturan: v.aturan,
        kontakResmi: v.kontakResmi,
        status: v.status,
        terverifikasi: v.terverifikasi,
        unggulan: v.unggulan,
        urutanUnggulan: v.urutanUnggulan,
        batasRescheduleJam: v.batasRescheduleJam,
        kebijakanRefund: v.kebijakanRefund,
        skemaBiaya: v.skemaBiaya,
        komisiPersen: v.komisiPersen,
        ownerId,
      },
      create: {
        slug: v.slug,
        nama: v.nama,
        kecamatan: v.kecamatan,
        alamat: v.alamat,
        lat: v.lat,
        lng: v.lng,
        jamBuka: v.jamBuka,
        jamTutup: v.jamTutup,
        jamLampu: v.jamLampu,
        parkirMobil: v.parkirMobil,
        parkirMotor: v.parkirMotor,
        parkirCatatan: v.parkirCatatan,
        aturan: v.aturan,
        kontakResmi: v.kontakResmi,
        status: v.status,
        terverifikasi: v.terverifikasi,
        unggulan: v.unggulan,
        urutanUnggulan: v.urutanUnggulan,
        batasRescheduleJam: v.batasRescheduleJam,
        kebijakanRefund: v.kebijakanRefund,
        skemaBiaya: v.skemaBiaya,
        komisiPersen: v.komisiPersen,
        ownerId,
      },
    });

    // Reset photos, facilities, addons, courts cleanly if reseeding without bookings
    await prisma.venuePhoto.deleteMany({ where: { venueId: venue.id } });
    await prisma.venuePhoto.createMany({
      data: v.photos.map((p) => ({
        venueId: venue.id,
        url: p.url,
        alt: p.alt,
        kategori: p.kategori,
        urutan: p.urutan,
      })),
    });

    await prisma.venueFacility.deleteMany({ where: { venueId: venue.id } });
    await prisma.venueFacility.createMany({
      data: v.facilitySlugs
        .map((slug) => facilityMap.get(slug))
        .filter((id): id is string => Boolean(id))
        .map((facilityId) => ({ venueId: venue.id, facilityId })),
    });

    const existingAddons = await prisma.addon.count({ where: { venueId: venue.id } });
    if (existingAddons === 0) {
      await prisma.addon.createMany({
        data: [
          { venueId: venue.id, nama: 'Sewa Raket Tenis', harga: 35000, satuan: 'per jam' },
          {
            venueId: venue.id,
            nama: 'Bola Tenis Baru (1 Tabung)',
            harga: 65000,
            satuan: 'per tabung',
          },
          { venueId: venue.id, nama: 'Air Mineral Dingin', harga: 8000, satuan: 'per botol' },
        ],
      });
    }

    const existingCourts = await prisma.court.findMany({ where: { venueId: venue.id } });
    if (existingCourts.length === 0) {
      for (const c of v.courts) {
        const createdCourt = await prisma.court.create({
          data: {
            venueId: venue.id,
            nama: c.nama,
            permukaan: c.permukaan,
            indoor: c.indoor,
            lampu: c.lampu,
          },
        });

        await prisma.priceRule.createMany({
          data: [
            {
              courtId: createdCourt.id,
              hari: DayType.weekday,
              jamMulai: v.jamBuka,
              jamSelesai: 16,
              hargaPerJam: c.offPeakPrice,
              isPrimeTime: false,
            },
            {
              courtId: createdCourt.id,
              hari: DayType.weekday,
              jamMulai: 16,
              jamSelesai: v.jamTutup,
              hargaPerJam: c.primePrice,
              isPrimeTime: true,
            },
            {
              courtId: createdCourt.id,
              hari: DayType.weekend,
              jamMulai: v.jamBuka,
              jamSelesai: v.jamTutup,
              hargaPerJam: c.primePrice,
              isPrimeTime: true,
            },
          ],
        });
      }
    }
  }

  // 4. Seed unverified info_saja venues (tidak tampil sebagai venue aktif terverifikasi)
  for (const info of INFO_SAJA_SEEDS) {
    await prisma.venue.upsert({
      where: { slug: info.slug },
      update: {
        nama: info.nama,
        kecamatan: info.kecamatan,
        alamat: info.alamat,
        lat: info.lat,
        lng: info.lng,
        status: VenueStatus.info_saja,
        terverifikasi: false,
        unggulan: false,
      },
      create: {
        slug: info.slug,
        nama: info.nama,
        kecamatan: info.kecamatan,
        alamat: info.alamat,
        lat: info.lat,
        lng: info.lng,
        jamBuka: 6,
        jamTutup: 21,
        status: VenueStatus.info_saja,
        terverifikasi: false,
        unggulan: false,
      },
    });
  }

  // 5. Seed 1 contoh booking terbayar pada [Venue A] untuk hari ini agar jadwal menunjukkan slot terisi
  const venueA = await prisma.venue.findUnique({
    where: { slug: 'venue-a' },
    include: { courts: true },
  });
  const firstCourt = venueA?.courts[0];

  if (venueA && firstCourt) {
    const existingSeedBooking = await prisma.booking.findUnique({
      where: { kode: 'LP-SEED-001' },
    });

    if (!existingSeedBooking) {
      await prisma.booking.create({
        data: {
          kode: 'LP-SEED-001',
          userId: pemainUser.id,
          pemesanNama: pemainUser.nama,
          pemesanNoWa: pemainUser.noWa ?? '6281234567890',
          pemesanEmail: pemainUser.email,
          venueId: venueA.id,
          courtId: firstCourt.id,
          tanggal: todayDbDate,
          status: 'lunas',
          total: 150000,
          sumber: 'online',
          slots: {
            create: [
              {
                courtId: firstCourt.id,
                tanggal: todayDbDate,
                jam: 18,
                harga: 150000,
                isPrimeTime: true,
              },
            ],
          },
          payment: {
            create: {
              metode: 'qris',
              status: 'lunas',
              jumlah: 150000,
              gatewayRef: 'MOCK-SEED-001',
              dibayarPada: new Date(),
            },
          },
        },
      });
    }

    const payoutCount = await prisma.payout.count({ where: { venueId: venueA.id } });
    if (payoutCount === 0) {
      await prisma.payout.createMany({
        data: [
          {
            venueId: venueA.id,
            periode: 'Minggu 1 Des 2026',
            jumlah: 1350000,
            status: 'dicairkan',
            dicairkanPada: new Date(),
          },
          {
            venueId: venueA.id,
            periode: 'Minggu 2 Des 2026',
            jumlah: 135000,
            status: 'menunggu',
          },
        ],
      });
    }
  }

  console.log('Seed LP Tennis selesai: 6 venue mitra ([Venue A]..[Venue F]) + 2 info_saja.');
}

main()
  .catch((error) => {
    console.error('Seed gagal:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
