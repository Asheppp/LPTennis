import 'server-only';
import { cache } from 'react';
import { DAFTAR_FASILITAS } from '@/lib/fasilitas';
import { ambilProfilSesi } from '@/lib/auth/sesi';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { venuePhotoUrl } from '@/lib/supabase/publik';

/** Tipe data dashboard mitra (bentuk ramah aplikasi dari RPC `mitra_*`). */

export type StatusSlot =
  'konfirmasi' | 'bayar' | 'lunas' | 'selesai' | 'diblokir' | 'lewat' | 'kosong';

export interface VenueMitra {
  id: string;
  slug: string;
  nama: string;
  kecamatan: string;
  alamat: string;
  jamBuka: number;
  jamTutup: number;
  bisaBooking: boolean;
}

export interface SlotJadwal {
  jam: number;
  status: StatusSlot;
  kode: string | null;
  pemesan: string | null;
  blokId: string | null;
  blokAlasan: string | null;
}

export interface LapanganJadwal {
  id: string;
  nama: string;
  slot: SlotJadwal[];
}

export interface JadwalHari {
  tanggal: string;
  jamBuka: number;
  jamTutup: number;
  lapangan: LapanganJadwal[];
}

export interface AntrianItem {
  kode: string;
  pemesanNama: string;
  noWa: string;
  courtNama: string;
  tanggal: string;
  jamMulai: number;
  durasiJam: number;
  total: number;
  status: string;
  ditahanSampai: string | null;
  waDibukaPada: string | null;
  dibuatPada: string;
  /** Pemain bayar tunai ke pengelola saat datang; jam ditahan sampai jam main. */
  bayarDiTempat: boolean;
  /** Diisi di antrian admin (semua venue). */
  venueNama?: string;
  venueSlug?: string;
}

export interface BookingItem {
  kode: string;
  pemesanNama: string;
  noWaSamaran: string;
  courtNama: string;
  tanggal: string;
  jamMulai: number;
  durasiJam: number;
  total: number;
  status: string;
  sumber: string;
  checkInPada: string | null;
  dibuatPada: string;
}

export interface PembayaranItem {
  kode: string;
  pemesanNama: string;
  courtNama: string;
  tanggal: string;
  jamMulai: number;
  metode: string;
  jumlah: number;
  referensi: string | null;
  dibayarPada: string;
}

export interface HargaItem {
  id: string;
  hari: 'weekday' | 'weekend';
  jamMulai: number;
  jamSelesai: number;
  hargaPerJam: number;
  primeTime: boolean;
}

export interface LapanganItem {
  id: string;
  nama: string;
  urutan: number;
  permukaan: string | null;
  indoor: boolean;
  lampu: boolean;
  aktif: boolean;
  harga: HargaItem[];
}

export interface FotoItem {
  id: string;
  path: string;
  url: string;
  alt: string;
  kategori: string;
  urutan: number;
}

export interface ProfilVenue {
  id: string;
  slug: string;
  nama: string;
  kecamatan: string;
  alamat: string;
  kodePos: string | null;
  lat: number;
  lng: number;
  jamBuka: number | null;
  jamTutup: number | null;
  jamLampu: string | null;
  parkirMobil: number;
  parkirMotor: number;
  parkirCatatan: string | null;
  aturan: string[];
  catatan: string | null;
  status: string;
  bisaBooking: boolean;
  batasRescheduleJam: number;
  kebijakanRefund: string | null;
  waBooking: string | null;
  kontakResmi: string | null;
  kontakTerverifikasi: boolean;
  fasilitas: string[];
  foto: FotoItem[];
}

export interface TeksWa {
  waAdmin: string;
  instruksiBayar: string;
  templateKonfirmasi: string;
  templateBayar: string;
  templateTunai: string;
  templateLunas: string;
  templateTolak: string;
  templateBatal: string;
  templatePengingat: string;
  batasKonfirmasiMenit: number;
  batasBayarMenit: number;
  batasBayarSebelumMainMenit: number;
}

function teksNilai(nilai: unknown): string {
  if (typeof nilai === 'string') return nilai;
  if (nilai === null || nilai === undefined) return '';
  return String(nilai);
}

function angkaNilai(nilai: unknown, bawaan: number): number {
  const n = typeof nilai === 'number' ? nilai : Number(nilai);
  return Number.isFinite(n) ? n : bawaan;
}

/** Venue yang boleh dikelola akun ini (mitra: keanggotaan; admin: semua venue mitra). */
export const ambilVenueMitra = cache(async (): Promise<VenueMitra[]> => {
  const profil = await ambilProfilSesi();
  if (!profil) return [];
  const supabase = await createSupabaseServerClient();

  let ids: string[] | null = null;
  if (profil.peran !== 'admin') {
    const { data: anggota, error } = await supabase
      .from('venue_members')
      .select('venue_id')
      .eq('user_id', profil.id);
    if (error) throw new Error(error.message);
    ids = (anggota ?? []).map((a) => a.venue_id);
    if (ids.length === 0) return [];
  }

  let query = supabase
    .from('venues')
    .select('id, slug, nama, kecamatan, alamat, jam_buka, jam_tutup, bisa_booking')
    .order('nama');
  if (ids) query = query.in('id', ids);
  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (data ?? []).map((v) => ({
    id: v.id,
    slug: v.slug,
    nama: v.nama,
    kecamatan: v.kecamatan,
    alamat: v.alamat,
    jamBuka: v.jam_buka ?? 6,
    jamTutup: v.jam_tutup ?? 22,
    bisaBooking: v.bisa_booking,
  }));
});

export interface RingkasanHari {
  bookingCount: number;
  waitingCount: number;
  revenue: number;
}

/** KPI hari: jumlah booking, yang menunggu bayar, dan pendapatan booking lunas/selesai. */
export async function ambilRingkasan(venueId: string, tanggal: string): Promise<RingkasanHari> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('bookings')
    .select('status, total')
    .eq('venue_id', venueId)
    .eq('tanggal', tanggal)
    .in('status', ['menunggu_konfirmasi', 'menunggu_bayar', 'lunas', 'selesai']);
  if (error) throw new Error(error.message);

  let revenue = 0;
  let waitingCount = 0;
  for (const b of data ?? []) {
    if (b.status === 'lunas' || b.status === 'selesai') revenue += b.total ?? 0;
    if (b.status === 'menunggu_bayar') waitingCount += 1;
  }
  return { bookingCount: (data ?? []).length, waitingCount, revenue };
}

export async function ambilJadwal(venueId: string, tanggal: string): Promise<JadwalHari> {
  const supabase = await createSupabaseServerClient();
  const [{ data, error }, venueRes] = await Promise.all([
    supabase.rpc('mitra_jadwal', { p_venue: venueId, p_tanggal: tanggal }),
    supabase.from('venues').select('jam_buka, jam_tutup').eq('id', venueId).maybeSingle(),
  ]);
  if (error) throw new Error(error.message);

  const peta = new Map<string, LapanganJadwal>();
  for (const row of data ?? []) {
    if (!row.court_id || row.jam === null) continue;
    let lapangan = peta.get(row.court_id);
    if (!lapangan) {
      lapangan = { id: row.court_id, nama: row.court_nama ?? 'Lapangan', slot: [] };
      peta.set(row.court_id, lapangan);
    }
    lapangan.slot.push({
      jam: row.jam,
      status: (row.status ?? 'kosong') as StatusSlot,
      kode: row.booking_kode,
      pemesan: row.pemesan_nama,
      blokId: row.blok_id,
      blokAlasan: row.blok_alasan,
    });
  }

  return {
    tanggal,
    jamBuka: venueRes.data?.jam_buka ?? 6,
    jamTutup: venueRes.data?.jam_tutup ?? 22,
    lapangan: [...peta.values()].map((l) => ({
      ...l,
      slot: l.slot.sort((a, b) => a.jam - b.jam),
    })),
  };
}

export async function ambilAntrian(venueId: string): Promise<AntrianItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('mitra_antrian', { p_venue: venueId });
  if (error) throw new Error(error.message);
  return (data ?? []).map((b) => ({
    kode: b.kode ?? '',
    pemesanNama: b.pemesan_nama ?? 'Pemesan',
    noWa: b.no_wa ?? '',
    courtNama: b.court_nama ?? '',
    tanggal: b.tanggal ?? '',
    jamMulai: b.jam_mulai ?? 0,
    durasiJam: b.durasi_jam ?? 1,
    total: b.total ?? 0,
    status: b.status ?? '',
    ditahanSampai: b.ditahan_sampai,
    waDibukaPada: b.wa_dibuka_pada,
    dibuatPada: b.dibuat_pada ?? '',
    bayarDiTempat: b.bayar_di_tempat ?? false,
  }));
}

export async function ambilBookingList(
  venueId: string,
  dari: string,
  sampai: string,
): Promise<BookingItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('mitra_booking_list', {
    p_venue: venueId,
    p_dari: dari,
    p_sampai: sampai,
  });
  if (error) throw new Error(error.message);
  return (data ?? []).map((b) => ({
    kode: b.kode ?? '',
    pemesanNama: b.pemesan_nama ?? 'Pemesan',
    noWaSamaran: b.no_wa_samaran ?? '',
    courtNama: b.court_nama ?? '',
    tanggal: b.tanggal ?? '',
    jamMulai: b.jam_mulai ?? 0,
    durasiJam: b.durasi_jam ?? 1,
    total: b.total ?? 0,
    status: b.status ?? '',
    sumber: b.sumber ?? 'online',
    checkInPada: b.check_in_pada,
    dibuatPada: b.dibuat_pada ?? '',
  }));
}

export async function ambilPembayaran(
  venueId: string,
  dari: string,
  sampai: string,
): Promise<PembayaranItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('mitra_pembayaran', {
    p_venue: venueId,
    p_dari: dari,
    p_sampai: sampai,
  });
  if (error) throw new Error(error.message);
  return (data ?? []).map((p) => ({
    kode: p.kode ?? '',
    pemesanNama: p.pemesan_nama ?? 'Pemesan',
    courtNama: p.court_nama ?? '',
    tanggal: p.tanggal ?? '',
    jamMulai: p.jam_mulai ?? 0,
    metode: p.metode ?? 'lainnya',
    jumlah: p.jumlah ?? 0,
    referensi: p.referensi,
    dibayarPada: p.dibayar_pada ?? '',
  }));
}

export async function ambilLapangan(venueId: string): Promise<LapanganItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('courts')
    .select(
      'id, nama, urutan, permukaan, indoor, lampu, aktif, price_rules ( id, hari, jam_mulai, jam_selesai, harga_per_jam, prime_time )',
    )
    .eq('venue_id', venueId)
    .order('urutan');
  if (error) throw new Error(error.message);

  return (data ?? []).map((c) => ({
    id: c.id,
    nama: c.nama,
    urutan: c.urutan,
    permukaan: c.permukaan,
    indoor: c.indoor,
    lampu: c.lampu,
    aktif: c.aktif,
    harga: [...c.price_rules]
      .sort(
        (a, b) =>
          a.hari.localeCompare(b.hari) ||
          a.jam_mulai - b.jam_mulai ||
          a.jam_selesai - b.jam_selesai,
      )
      .map((r) => ({
        id: r.id,
        hari: r.hari as 'weekday' | 'weekend',
        jamMulai: r.jam_mulai,
        jamSelesai: r.jam_selesai,
        hargaPerJam: r.harga_per_jam,
        primeTime: r.prime_time,
      })),
  }));
}

export async function ambilProfilVenue(venueId: string): Promise<ProfilVenue | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('venues')
    .select(
      `id, slug, nama, kecamatan, alamat, kode_pos, lat, lng, jam_buka, jam_tutup, jam_lampu,
       parkir_mobil, parkir_motor, parkir_catatan, aturan, catatan, status, bisa_booking,
       batas_reschedule_jam, kebijakan_refund, fasilitas,
       venue_contacts ( kontak_resmi, kontak_terverifikasi, wa_booking ),
       venue_photos ( id, storage_path, alt, kategori, urutan )`,
    )
    .eq('id', venueId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  const kontak = data.venue_contacts;
  return {
    id: data.id,
    slug: data.slug,
    nama: data.nama,
    kecamatan: data.kecamatan,
    alamat: data.alamat,
    kodePos: data.kode_pos,
    lat: data.lat,
    lng: data.lng,
    jamBuka: data.jam_buka,
    jamTutup: data.jam_tutup,
    jamLampu: data.jam_lampu,
    parkirMobil: data.parkir_mobil,
    parkirMotor: data.parkir_motor,
    parkirCatatan: data.parkir_catatan,
    aturan: data.aturan ?? [],
    catatan: data.catatan,
    status: data.status,
    bisaBooking: data.bisa_booking,
    batasRescheduleJam: data.batas_reschedule_jam,
    kebijakanRefund: data.kebijakan_refund,
    waBooking: kontak?.wa_booking ?? null,
    kontakResmi: kontak?.kontak_resmi ?? null,
    kontakTerverifikasi: kontak?.kontak_terverifikasi ?? false,
    fasilitas: data.fasilitas ?? [],
    foto: [...(data.venue_photos ?? [])]
      .sort((a, b) => a.urutan - b.urutan)
      .map((p) => ({
        id: p.id,
        path: p.storage_path,
        url: venuePhotoUrl(p.storage_path),
        alt: p.alt,
        kategori: p.kategori,
        urutan: p.urutan,
      })),
  };
}

export async function ambilTeksWa(): Promise<TeksWa> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('mitra_teks_wa');
  if (error) throw new Error(error.message);
  const nilai = (data ?? {}) as Record<string, unknown>;
  return {
    waAdmin: teksNilai(nilai.wa_admin),
    instruksiBayar: teksNilai(nilai.instruksi_bayar),
    templateKonfirmasi: teksNilai(nilai.template_wa_konfirmasi),
    templateBayar: teksNilai(nilai.template_wa_bayar),
    templateTunai: teksNilai(nilai.template_wa_tunai),
    templateLunas: teksNilai(nilai.template_wa_lunas),
    templateTolak: teksNilai(nilai.template_wa_tolak),
    templateBatal: teksNilai(nilai.template_wa_batal),
    templatePengingat: teksNilai(nilai.template_wa_pengingat),
    batasKonfirmasiMenit: angkaNilai(nilai.batas_konfirmasi_menit, 60),
    batasBayarMenit: angkaNilai(nilai.batas_bayar_menit, 180),
    batasBayarSebelumMainMenit: angkaNilai(nilai.batas_bayar_sebelum_main_menit, 120),
  };
}

export interface FasilitasItem {
  slug: string;
  nama: string;
}

export async function ambilFasilitas(): Promise<FasilitasItem[]> {
  return [...DAFTAR_FASILITAS].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
}

export interface PencairanMitra {
  id: string;
  periodeMulai: string;
  periodeSelesai: string;
  jumlah: number;
  status: string;
  dicairkanPada: string | null;
}

/** Riwayat status pencairan dana venue (PRD-ADMIN AD-36 / M-08). Dibatasi RLS `payouts`. */
export async function ambilPencairanMitra(venueId: string): Promise<PencairanMitra[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('payouts')
    .select('id, periode_mulai, periode_selesai, jumlah, status, dicairkan_pada')
    .eq('venue_id', venueId)
    .order('periode_mulai', { ascending: false })
    .limit(24);
  if (error) throw new Error(error.message);
  return (data ?? []).map((p) => ({
    id: p.id,
    periodeMulai: p.periode_mulai,
    periodeSelesai: p.periode_selesai,
    jumlah: p.jumlah,
    status: p.status,
    dicairkanPada: p.dicairkan_pada,
  }));
}
