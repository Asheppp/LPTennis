/**
 * Sekitar 40 booking contoh untuk 7 hari ke depan, supaya papan jadwal mitra dan slot terisi
 * terlihat realistis. Dibuat deterministik dari slug + tanggal, jadi sama setiap kali dibuka.
 */
import { resolveSlotPrice } from '@/lib/pricing';
import { bookingCodeFromSeed, hashString } from '@/lib/store/hash';
import type { BookingRecord, PaymentMethod, VenueRecord } from '@/lib/store/types';
import { addDaysToWibDateString, isWibWeekend } from '@/lib/timezone';

const CUSTOMER_NAMES = [
  'Dimas Saputra',
  'Ayu Lestari',
  'Bagus Wicaksono',
  'Citra Maharani',
  'Fajar Nugroho',
  'Galih Pramudya',
  'Hana Kusuma',
  'Indra Setiawan',
  'Joko Santoso',
  'Kartika Dewi',
  'Laras Ayuningtyas',
  'Made Ardana',
  'Nadia Putri',
  'Oki Firmansyah',
  'Putri Rahayu',
  'Rizky Hidayat',
  'Sekar Arum',
  'Teguh Prasetyo',
];

const ONLINE_METHODS: PaymentMethod[] = ['qris', 'ewallet', 'va'];
const SEED_DAYS = 7;
/** Peluang satu venue punya booking contoh di satu hari. */
const SEED_CHANCE_PERCENT = 72;
/** Booking contoh ke-n yang menjadi milik akun pemain demo (untuk halaman riwayat). */
const DEMO_PLAYER_BOOKING_INDEXES = new Set([3, 11, 20]);

export function buildSeedBookings(venues: VenueRecord[], todayStr: string): BookingRecord[] {
  const bookings: BookingRecord[] = [];
  const bookable = venues.filter((v) => v.bisaBooking && v.jamBuka !== null && v.jamTutup !== null);

  for (let day = 0; day < SEED_DAYS; day++) {
    const tanggal = addDaysToWibDateString(todayStr, day);
    const isWeekend = isWibWeekend(tanggal);

    for (const venue of bookable) {
      const courts = venue.courts.filter((c) => c.aktif);
      if (courts.length === 0) continue;

      const h = hashString(`seed|${venue.slug}|${tanggal}`);
      if (h % 100 >= SEED_CHANCE_PERCENT) continue;

      const court = courts[(h >>> 7) % courts.length]!;
      const duration = (h >>> 11) % 3 === 0 ? 2 : 1;
      const openSpan = venue.jamTutup! - venue.jamBuka! - duration + 1;
      if (openSpan <= 0) continue;
      const startHour = venue.jamBuka! + ((h >>> 4) % openSpan);

      const slots = [];
      for (let jam = startHour; jam < startHour + duration; jam++) {
        const price = resolveSlotPrice(court.priceRules, isWeekend, jam);
        if (price) slots.push({ jam, harga: price.harga, isPrimeTime: price.isPrimeTime });
      }
      if (slots.length === 0) continue;

      const index = bookings.length;
      const isDemoPlayer = DEMO_PLAYER_BOOKING_INDEXES.has(index);
      const isWalkIn = !isDemoPlayer && (h >>> 13) % 5 === 0;
      const isRoutine = !isWalkIn && !isDemoPlayer && (h >>> 17) % 6 === 0;
      const nama = isDemoPlayer
        ? 'Raka Pratama'
        : CUSTOMER_NAMES[(h >>> 19) % CUSTOMER_NAMES.length]!;
      const createdAt = `${addDaysToWibDateString(tanggal, -1)}T09:00:00.000+07:00`;

      bookings.push({
        kode: bookingCodeFromSeed(`${venue.slug}|${tanggal}`),
        userId: isDemoPlayer ? 'u-pemain-1' : null,
        pemesanNama: nama,
        pemesanNoWa: '08xx-xxxx-xxxx',
        pemesanEmail: null,
        venueId: venue.id,
        courtId: court.id,
        tanggal,
        slots,
        addons: [],
        status: 'lunas',
        total: slots.reduce((sum, s) => sum + s.harga, 0),
        dikunciSampai: null,
        sumber: isWalkIn ? 'walk_in' : 'online',
        rutinId: isRoutine ? `rutin-${venue.slug}-${court.id}` : null,
        checkedInAt: null,
        metodeBayar: isWalkIn ? 'tunai' : ONLINE_METHODS[(h >>> 23) % ONLINE_METHODS.length]!,
        dibayarPada: createdAt,
        refundPada: null,
        createdAt,
        seed: true,
      });
    }
  }

  return bookings;
}
