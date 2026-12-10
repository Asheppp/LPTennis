/**
 * Baris seed dari data prototipe di `src/data/`. Dipakai bersama oleh:
 * - `scripts/generate-seed.ts` → `supabase/seed.sql` (untuk `npm run db:seed` lewat CLI)
 * - `scripts/seed-data.ts` → mengisi database lewat API dengan secret key
 * Relasi memakai slug venue (dan urutan lapangan), bukan UUID, supaya seed idempoten.
 */
import { FACILITIES } from '@/data/facilities';
import { BASE_VENUES } from '@/data/venues';

export function buildSeedRows() {
  const facilities = FACILITIES.map((f) => ({ slug: f.slug, nama: f.nama }));

  const venues = BASE_VENUES.map((v) => ({
    slug: v.slug,
    nama: v.nama,
    kecamatan: v.kecamatan,
    alamat: v.alamat,
    kode_pos: v.kodePos,
    lat: v.lat,
    lng: v.lng,
    google_place_id: v.googlePlaceId,
    jam_buka: v.jamBuka,
    jam_tutup: v.jamTutup,
    jam_lampu: v.jamLampu,
    parkir_mobil: v.parkirMobil,
    parkir_motor: v.parkirMotor,
    parkir_catatan: v.parkirCatatan,
    aturan: v.aturan,
    catatan: v.catatan,
    status: v.status,
    prioritas_kemitraan: v.prioritasKemitraan,
    terverifikasi: v.terverifikasi,
    bisa_booking: v.bisaBooking,
    unggulan: v.unggulan,
    urutan_unggulan: v.urutanUnggulan,
    batas_reschedule_jam: v.batasRescheduleJam,
    kebijakan_refund: v.kebijakanRefund,
    skema_biaya: v.skemaBiaya,
    komisi_persen: v.komisiPersen,
    biaya_langganan_bulanan: v.biayaLanggananBulanan,
    data_contoh: true,
  }));

  // Kontak contoh (08xx-xxxx-xxxx), belum terverifikasi sehingga tidak tampil ke publik.
  const contacts = BASE_VENUES.filter((v) => v.kontakResmi).map((v) => ({
    slug: v.slug,
    kontak_resmi: v.kontakResmi!,
    kontak_terverifikasi: false,
  }));

  const venueFacilities = BASE_VENUES.flatMap((v) =>
    v.facilities.map((f) => ({ slug: v.slug, facility_slug: f })),
  );

  const photos = BASE_VENUES.flatMap((v) =>
    v.photos.map((p, i) => ({
      slug: v.slug,
      // Path di bucket `venue-photos` (diunggah oleh `npm run db:foto`).
      storage_path: p.url.replace(/^\/venues\//, ''),
      alt: p.alt,
      kategori: p.kategori,
      urutan: i + 1,
      kredit_nama: p.sumber?.nama ?? null,
      kredit_url: p.sumber?.url ?? null,
    })),
  );

  const courts = BASE_VENUES.flatMap((v) =>
    v.courts.map((c, i) => ({
      slug: v.slug,
      urutan: i + 1,
      nama: c.nama,
      permukaan: c.permukaan,
      indoor: c.indoor,
      lampu: c.lampu,
      aktif: c.aktif,
    })),
  );

  const priceRules = BASE_VENUES.flatMap((v) =>
    v.courts.flatMap((c, i) =>
      c.priceRules.map((r) => ({
        slug: v.slug,
        urutan: i + 1,
        hari: r.hari,
        jam_mulai: r.jamMulai,
        jam_selesai: r.jamSelesai,
        harga_per_jam: r.hargaPerJam,
        prime_time: r.isPrimeTime,
      })),
    ),
  );

  const addons = BASE_VENUES.flatMap((v) =>
    v.addons.map((a) => ({
      slug: v.slug,
      nama: a.nama,
      harga: a.harga,
      satuan: a.satuan,
      aktif: a.aktif,
    })),
  );

  return { facilities, venues, contacts, venueFacilities, photos, courts, priceRules, addons };
}

export type SeedRows = ReturnType<typeof buildSeedRows>;
