import 'server-only';
import { cache } from 'react';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { createSupabasePublicClient, venuePhotoUrl } from '@/lib/supabase/publik';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';
import { DemoError } from './errors';
import { KATALOG_PROTOTIPE, setKatalog, type KatalogVenue, type SlotTerisiRecord } from './katalog';
import type {
  CourtSurface,
  DayType,
  PhotoCategory,
  VenueFeeModel,
  VenueRecord,
  VenueStatus,
} from './types';

/** Berapa hari ke depan ketersediaan slot dimuat (sama dengan pilihan tanggal di halaman venue). */
const HARI_KETERSEDIAAN = 7;

const SELECT_VENUE = `
  id, slug, nama, kecamatan, alamat, kode_pos, lat, lng, google_place_id, jam_buka, jam_tutup,
  jam_lampu, parkir_mobil, parkir_motor, parkir_catatan, aturan, catatan, status,
  prioritas_kemitraan, terverifikasi, bisa_booking, unggulan, urutan_unggulan,
  batas_reschedule_jam, kebijakan_refund, skema_biaya, komisi_persen, biaya_langganan_bulanan,
  data_contoh,
  venue_contacts ( kontak_resmi, kontak_terverifikasi ),
  venue_facilities ( facility_slug ),
  venue_photos ( id, storage_path, alt, kategori, urutan, kredit_nama, kredit_url ),
  courts (
    id, urutan, nama, permukaan, indoor, lampu, aktif,
    price_rules ( hari, jam_mulai, jam_selesai, harga_per_jam, prime_time )
  ),
  addons ( id, nama, harga, satuan, aktif )
`;

class KatalogError extends DemoError {}

async function ambilDariSupabase(): Promise<KatalogVenue> {
  const db = createSupabasePublicClient();
  const today = getWibTodayString(new Date());
  const lastDay = addDaysToWibDateString(today, HARI_KETERSEDIAAN - 1);

  const [venuesRes, facilitiesRes, slotsRes] = await Promise.all([
    db.from('venues').select(SELECT_VENUE).order('nama'),
    db.from('facilities').select('slug, nama').order('nama'),
    db
      .from('slot_availability')
      .select('court_id, tanggal, jam, status')
      .gte('tanggal', today)
      .lte('tanggal', lastDay),
  ]);
  const error = venuesRes.error ?? facilitiesRes.error ?? slotsRes.error;
  if (error) {
    throw new KatalogError(`Gagal memuat data venue dari Supabase: ${error.message}`);
  }

  const venues: VenueRecord[] = (venuesRes.data ?? []).map((v) => {
    const kontak = v.venue_contacts;
    return {
      id: v.id,
      slug: v.slug,
      nama: v.nama,
      kecamatan: v.kecamatan,
      alamat: v.alamat,
      kodePos: v.kode_pos,
      lat: v.lat,
      lng: v.lng,
      googlePlaceId: v.google_place_id,
      jamBuka: v.jam_buka,
      jamTutup: v.jam_tutup,
      jamLampu: v.jam_lampu,
      parkirMobil: v.parkir_mobil,
      parkirMotor: v.parkir_motor,
      parkirCatatan: v.parkir_catatan,
      aturan: v.aturan,
      catatan: v.catatan,
      ringkasanLapangan: null,
      // RLS hanya mengembalikan kontak yang sudah diverifikasi admin.
      kontakResmi: kontak?.kontak_terverifikasi ? kontak.kontak_resmi : null,
      status: v.status as VenueStatus,
      prioritasKemitraan: v.prioritas_kemitraan,
      terverifikasi: v.terverifikasi,
      bisaBooking: v.bisa_booking,
      unggulan: v.unggulan,
      urutanUnggulan: v.urutan_unggulan,
      batasRescheduleJam: v.batas_reschedule_jam,
      kebijakanRefund: v.kebijakan_refund,
      skemaBiaya: v.skema_biaya as VenueFeeModel,
      komisiPersen: Number(v.komisi_persen),
      biayaLanggananBulanan: v.biaya_langganan_bulanan,
      // Pemilik venue dibaca lewat sesi mitra (Tahap 4), bukan dari katalog publik.
      ownerId: null,
      dataContoh: v.data_contoh,
      facilities: v.venue_facilities.map((f) => f.facility_slug),
      photos: [...v.venue_photos]
        .sort((a, b) => a.urutan - b.urutan)
        .map((p) => ({
          id: p.id,
          url: venuePhotoUrl(p.storage_path),
          alt: p.alt,
          kategori: p.kategori as PhotoCategory,
          ...(p.kredit_nama && p.kredit_url
            ? { sumber: { nama: p.kredit_nama, url: p.kredit_url } }
            : {}),
        })),
      courts: [...v.courts]
        .sort((a, b) => a.urutan - b.urutan)
        .map((c) => ({
          id: c.id,
          nama: c.nama,
          permukaan: c.permukaan as CourtSurface | null,
          indoor: c.indoor,
          lampu: c.lampu,
          aktif: c.aktif,
          priceRules: [...c.price_rules]
            .sort((a, b) => a.hari.localeCompare(b.hari) || a.jam_mulai - b.jam_mulai)
            .map((r) => ({
              hari: r.hari as DayType,
              jamMulai: r.jam_mulai,
              jamSelesai: r.jam_selesai,
              hargaPerJam: r.harga_per_jam,
              isPrimeTime: r.prime_time,
            })),
        })),
      addons: [...v.addons]
        .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
        .map((a) => ({
          id: a.id,
          nama: a.nama,
          harga: a.harga,
          satuan: a.satuan,
          aktif: a.aktif,
        })),
    };
  });

  const slotTerisi: SlotTerisiRecord[] = (slotsRes.data ?? [])
    .filter((s) => s.court_id && s.tanggal && s.jam !== null && s.status)
    .map((s) => ({
      courtId: s.court_id!,
      tanggal: s.tanggal!,
      jam: s.jam!,
      status: s.status as SlotTerisiRecord['status'],
    }));

  return {
    sumber: 'supabase',
    venues,
    facilities: facilitiesRes.data ?? [],
    slotTerisi,
    dimuatPada: new Date().toISOString(),
  };
}

/** Satu kali per request (React `cache`), dibagi layout dan halaman. */
const ambilKatalog = cache(async (): Promise<KatalogVenue> => {
  if (!getSupabasePublicEnv()) return KATALOG_PROTOTIPE;
  return ambilDariSupabase();
});

/**
 * Memuat katalog venue (Supabase bila `.env.local` terisi, selain itu data prototipe) dan
 * menjadikannya katalog aktif untuk fungsi store di server. Halaman yang memakai fungsi store
 * venue di server wajib memanggil ini dulu.
 */
export async function muatKatalogVenue(): Promise<KatalogVenue> {
  const katalog = await ambilKatalog();
  setKatalog(katalog);
  return katalog;
}
