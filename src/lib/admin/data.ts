import 'server-only';
import type { FilterAdmin } from '@/lib/admin/rentang';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Pembaca data panel admin (Tahap 6). Semua lewat RPC yang memeriksa peran di database
 * (migrasi `admin_rekap`, `admin_operasional`), dengan sesi pengguna yang sedang masuk.
 */

export class AdminDataError extends Error {}

async function rpc<T>(nama: string, args: Record<string, unknown> = {}): Promise<T> {
  const supabase = await createSupabaseServerClient();
  // Nama RPC dinamis: tipe hasil ditetapkan oleh pemanggil (jsonb dari fungsi admin_*).
  const { data, error } = await (
    supabase.rpc as unknown as (
      n: string,
      a: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: { message: string; details?: string | null } | null }>
  )(nama, args);
  if (error) {
    console.error(`[admin] ${nama} gagal:`, error.message, error.details ?? '');
    throw new AdminDataError(error.details || error.message);
  }
  return data as T;
}

export function filterJson(f: FilterAdmin): Record<string, string[]> {
  const hasil: Record<string, string[]> = {};
  for (const k of ['venue', 'kecamatan', 'perangkat', 'sumber'] as const) {
    if (f[k].length) hasil[k] = f[k];
  }
  return hasil;
}

// Rekap -----------------------------------------------------------------------------------------

export interface AngkaPeriode {
  kunjungan: number;
  tampilan_halaman: number | null;
  tampilan_venue: number;
  pengunjung_unik: number;
  pengunjung_baru: number;
  booking_diajukan: number;
  booking_dikonfirmasi: number;
  booking_lunas: number;
  booking_hangus: number;
  booking_batal: number;
  waktu_respons_menit: number | null;
  pemesan_unik: number;
  pemesan_baru: number;
  rata_booking_per_pemesan: number | null;
  pendapatan: number;
  konversi: number | null;
  rata_nilai_booking: number | null;
  okupansi: number | null;
}

export interface TitikTren {
  mulai: string;
  kunjungan: number;
  tampilan_halaman: number;
  tampilan_venue: number;
  pengunjung_unik: number;
  pengunjung_baru: number;
  pengunjung_kembali: number;
  booking_lunas: number;
  pendapatan: number;
}

export interface Ringkasan {
  periode: { dari: string; sampai: string };
  periode_sebelumnya: { dari: string; sampai: string };
  saat_ini: AngkaPeriode;
  sebelumnya: AngkaPeriode;
  tren: TitikTren[];
}

export type Satuan = 'hari' | 'minggu' | 'bulan';

export function ambilRingkasan(dari: string, sampai: string, f: FilterAdmin) {
  return rpc<Ringkasan>('admin_summary', { p_dari: dari, p_sampai: sampai, p_filter: filterJson(f) });
}

export function ambilTren(dari: string, sampai: string, satuan: Satuan, f: FilterAdmin) {
  return rpc<TitikTren[]>('admin_trend', {
    p_dari: dari,
    p_sampai: sampai,
    p_satuan: satuan,
    p_filter: filterJson(f),
  });
}

export interface BarisDimensi {
  kunci: string;
  kunjungan: number;
  pengunjung: number;
  booking_lunas: number;
  konversi: number | null;
}

export interface BarisHalaman {
  kunci: string;
  tampilan: number;
  pengunjung: number;
}

export interface BarisVenueDilihat {
  kunci: string;
  label: string;
  slug: string;
  kecamatan: string;
  tampilan_venue: number;
  booking_lunas: number;
  konversi: number | null;
}

export interface BarisJumlah {
  kunci: string;
  jumlah: number;
}

type PetaDimensi = {
  sumber: BarisDimensi;
  perangkat: BarisDimensi;
  halaman: BarisHalaman;
  venue: BarisVenueDilihat;
  kota: BarisJumlah;
  pencarian: BarisJumlah;
};

export function ambilRincian<D extends keyof PetaDimensi>(
  dari: string,
  sampai: string,
  dimensi: D,
  f: FilterAdmin,
) {
  return rpc<PetaDimensi[D][]>('admin_visitor_breakdown', {
    p_dari: dari,
    p_sampai: sampai,
    p_dimensi: dimensi,
    p_filter: filterJson(f),
  });
}

export interface LangkahCorong {
  langkah: string;
  jumlah: number;
}

export function ambilCorong(dari: string, sampai: string, f: FilterAdmin) {
  return rpc<LangkahCorong[]>('admin_funnel', {
    p_dari: dari,
    p_sampai: sampai,
    p_filter: filterJson(f),
  });
}

export interface SelHeatmap {
  hari: number;
  jam: number;
  nilai: number;
}

export function ambilHeatmap(
  dari: string,
  sampai: string,
  jenis: 'kunjungan' | 'booking',
  f: FilterAdmin,
) {
  return rpc<SelHeatmap[]>('admin_heatmap', {
    p_dari: dari,
    p_sampai: sampai,
    p_jenis: jenis,
    p_filter: filterJson(f),
  });
}

export interface RingkasanPemesan {
  saat_ini: AngkaPeriode;
  sebelumnya: AngkaPeriode;
  tren: Array<{ mulai: string; baru: number; kembali: number }>;
}

export function ambilRingkasanPemesan(
  dari: string,
  sampai: string,
  satuan: Satuan,
  f: FilterAdmin,
) {
  return rpc<RingkasanPemesan>('admin_customer_summary', {
    p_dari: dari,
    p_sampai: sampai,
    p_satuan: satuan,
    p_filter: filterJson(f),
  });
}

export interface PerformaVenue {
  venue_id: string;
  nama: string;
  slug: string;
  kecamatan: string;
  booking_lunas: number;
  walk_in: number;
  jam_terjual: number;
  pendapatan: number;
  okupansi: number | null;
  pembatalan: number;
}

export function ambilPerformaVenue(dari: string, sampai: string, f: FilterAdmin) {
  return rpc<PerformaVenue[]>('admin_venue_performance', {
    p_dari: dari,
    p_sampai: sampai,
    p_filter: filterJson(f),
  });
}

// Pemesan ---------------------------------------------------------------------------------------

export interface BarisPemesan {
  id: string;
  nama: string;
  wa_samaran: string | null;
  email_samaran: string | null;
  punya_akun: boolean;
  dihapus: boolean;
  booking_total: number;
  booking_lunas: number;
  total_belanja: number;
  booking_pertama: string | null;
  booking_terakhir: string | null;
}

export function ambilDaftarPemesan(opsi: {
  cari?: string;
  venue?: string | null;
  urut?: string;
  batas?: number;
  offset?: number;
}) {
  return rpc<{ total: number; baris: BarisPemesan[] }>('admin_customers', {
    p_cari: opsi.cari || null,
    p_venue: opsi.venue || null,
    p_urut: opsi.urut ?? 'terakhir',
    p_batas: opsi.batas ?? 25,
    p_offset: opsi.offset ?? 0,
  });
}

export interface DetailPemesan {
  profil: BarisPemesan & { dibuat_pada: string; dihapus_pada: string | null };
  booking: Array<{
    kode: string;
    venue: string;
    lapangan: string;
    tanggal: string;
    jam_mulai: number;
    durasi_jam: number;
    status: string;
    total: number;
    dibuat_pada: string;
  }>;
  jalur: Array<{
    waktu: string;
    event: string;
    path: string | null;
    venue: string | null;
    sumber: string | null;
    perangkat: string | null;
  }>;
}

export function ambilDetailPemesan(id: string) {
  return rpc<DetailPemesan>('admin_customer_detail', { p_id: id });
}

// Operasional -----------------------------------------------------------------------------------

export interface Perhatian {
  menunggu_konfirmasi: number;
  menunggu_bayar: number;
  hampir_hangus: number;
  pengajuan_menunggu: number;
  refund_menunggu: number;
  antrian: Array<{
    kode: string;
    status: string;
    venue: string;
    tanggal: string;
    jam_mulai: number;
    ditahan_sampai: string | null;
    wa_dibuka: boolean;
  }>;
  pengajuan: Array<{ id: string; nama_venue: string; kecamatan: string; dibuat_pada: string }>;
  refund: Array<{ id: string; kode: string; jumlah: number; status: string; dibuat_pada: string }>;
  venue_tanpa_foto: Array<{ id: string; nama: string; slug: string }>;
  terbaru: Array<{
    jenis: 'booking' | 'pengajuan';
    kode?: string;
    id?: string;
    status: string;
    venue: string;
    sumber?: string;
    waktu: string;
  }>;
}

export function ambilPerhatian() {
  return rpc<Perhatian>('admin_perhatian');
}

export interface AntrianAdmin {
  kode: string;
  venue_id: string;
  venue_nama: string;
  venue_slug: string;
  pemesan_nama: string | null;
  no_wa: string | null;
  court_nama: string;
  tanggal: string;
  jam_mulai: number;
  durasi_jam: number;
  total: number;
  status: string;
  ditahan_sampai: string | null;
  wa_dibuka_pada: string | null;
  dibuat_pada: string;
  bayar_di_tempat: boolean;
}

export function ambilAntrianAdmin(venue: string | null) {
  return rpc<AntrianAdmin[]>('admin_antrian', { p_venue: venue });
}

export interface BarisBooking {
  kode: string;
  status: string;
  sumber: string;
  venue: string;
  venue_id: string;
  lapangan: string;
  tanggal: string;
  jam_mulai: number;
  durasi_jam: number;
  total: number;
  pemesan: string | null;
  wa_samaran: string | null;
  customer_id: string | null;
  dibuat_pada: string;
  check_in_pada: string | null;
}

export function ambilDaftarBooking(opsi: {
  cari?: string;
  status?: string[];
  venue?: string | null;
  dari?: string | null;
  sampai?: string | null;
  tanggalDibuat?: boolean;
  batas?: number;
  offset?: number;
}) {
  return rpc<{ total: number; baris: BarisBooking[] }>('admin_bookings', {
    p_cari: opsi.cari || null,
    p_status: opsi.status?.length ? opsi.status : null,
    p_venue: opsi.venue || null,
    p_dari: opsi.dari || null,
    p_sampai: opsi.sampai || null,
    p_tanggal_dibuat: opsi.tanggalDibuat ?? false,
    p_batas: opsi.batas ?? 25,
    p_offset: opsi.offset ?? 0,
  });
}

export interface DetailBooking {
  kode: string;
  status: string;
  sumber: string;
  tanggal: string;
  jam_mulai: number;
  durasi_jam: number;
  total: number;
  ditahan_sampai: string | null;
  bayar_di_tempat: boolean;
  dibuat_pada: string;
  wa_dibuka_pada: string | null;
  dikonfirmasi_pada: string | null;
  dilunasi_pada: string | null;
  check_in_pada: string | null;
  alasan_batal: string | null;
  catatan_admin: string | null;
  venue: { id: string; nama: string; slug: string };
  lapangan: string;
  pemesan: { id: string; nama: string; wa_samaran: string | null } | null;
  tambahan: Array<{ nama: string; qty: number; harga_satuan: number }>;
  pembayaran: Array<{
    id: string;
    metode: string;
    jumlah: number;
    referensi: string | null;
    dibayar_pada: string;
    dicatat_oleh: string | null;
  }>;
  refund: Array<{
    id: string;
    jumlah: number;
    alasan: string;
    status: string;
    dibuat_pada: string;
    selesai_pada: string | null;
  }>;
  riwayat: Array<{ waktu: string; event: string; properti: Record<string, unknown> }>;
}

export function ambilDetailBooking(kode: string) {
  return rpc<DetailBooking>('admin_booking_detail', { p_kode: kode });
}

export interface BarisPembayaran {
  id: string;
  kode: string;
  sumber: string;
  venue: string;
  metode: string;
  jumlah: number;
  referensi: string | null;
  dibayar_pada: string;
  dicatat_oleh: string | null;
}

export function ambilPembayaranAdmin(opsi: {
  dari: string;
  sampai: string;
  venue?: string | null;
  batas?: number;
  offset?: number;
}) {
  return rpc<{
    total: number;
    jumlah_total: number;
    per_metode: Record<string, number>;
    baris: BarisPembayaran[];
  }>('admin_payments', {
    p_dari: opsi.dari,
    p_sampai: opsi.sampai,
    p_venue: opsi.venue || null,
    p_batas: opsi.batas ?? 50,
    p_offset: opsi.offset ?? 0,
  });
}

export interface BarisRefund {
  id: string;
  kode: string;
  venue: string;
  jumlah: number;
  alasan: string;
  status: string;
  dibuat_pada: string;
  selesai_pada: string | null;
  diproses_oleh: string | null;
}

export function ambilRefund(status: string[] | null = null) {
  return rpc<BarisRefund[]>('admin_refunds', { p_status: status });
}

export interface VenueAdmin {
  id: string;
  slug: string;
  nama: string;
  kecamatan: string;
  status: string;
  terverifikasi: boolean;
  bisa_booking: boolean;
  unggulan: boolean;
  urutan_unggulan: number | null;
  data_contoh: boolean;
  jumlah_lapangan: number;
  jumlah_foto: number;
  foto_utama: string | null;
  kontak_terverifikasi: boolean;
  mitra: string[];
}

export function ambilVenueAdmin() {
  return rpc<VenueAdmin[]>('admin_venues');
}

export interface Pengajuan {
  id: string;
  nama_pemilik: string;
  no_wa: string;
  email: string;
  nama_venue: string;
  kecamatan: string;
  alamat: string;
  jumlah_lapangan: number | null;
  status: 'menunggu' | 'disetujui' | 'ditolak';
  catatan: string | null;
  venue_id: string | null;
  venue_slug: string | null;
  ditinjau_pada: string | null;
  ditinjau_oleh: string | null;
  dibuat_pada: string;
}

export function ambilPengajuan(status: string | null) {
  return rpc<Pengajuan[]>('admin_pengajuan', { p_status: status });
}

export interface AkunAdmin {
  id: string;
  nama: string;
  email: string;
  peran: 'pemain' | 'mitra' | 'admin' | 'pemantau';
  aktif: boolean;
  dibuat_pada: string;
  terakhir_masuk: string | null;
  diundang: boolean;
  venue: Array<{ id: string; nama: string; peran: string }>;
}

export function ambilAkun() {
  return rpc<AkunAdmin[]>('admin_akun');
}

export interface BarisLog {
  id: number;
  waktu: string;
  pengguna: string;
  aksi: string;
  objek: string;
  objek_id: string | null;
  sebelum: Record<string, unknown> | null;
  sesudah: Record<string, unknown> | null;
}

export function ambilLog(opsi: {
  objek?: string | null;
  aksi?: string | null;
  dari?: string | null;
  sampai?: string | null;
  batas?: number;
  offset?: number;
}) {
  return rpc<{ total: number; baris: BarisLog[] }>('admin_log', {
    p_objek: opsi.objek || null,
    p_aksi: opsi.aksi || null,
    p_dari: opsi.dari || null,
    p_sampai: opsi.sampai || null,
    p_batas: opsi.batas ?? 50,
    p_offset: opsi.offset ?? 0,
  });
}

export interface PengaturanAdmin {
  kunci: string;
  nilai: unknown;
  diperbarui_pada: string | null;
}

export async function ambilPengaturan(): Promise<Record<string, unknown>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from('settings').select('kunci, nilai');
  if (error) throw new AdminDataError(error.message);
  return Object.fromEntries((data ?? []).map((r) => [r.kunci, r.nilai]));
}

export async function ambilDaftarVenueRingkas(): Promise<
  Array<{ id: string; nama: string; kecamatan: string }>
> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('venues')
    .select('id, nama, kecamatan')
    .order('nama');
  if (error) throw new AdminDataError(error.message);
  return data ?? [];
}

// Pencairan (Tahap 7, AD-36) ----------------------------------------------------------------------

export interface BarisPencairan {
  venue_id: string;
  nama: string;
  skema_biaya: 'komisi' | 'langganan' | 'gratis';
  komisi_persen: number;
  diterima: number;
  refund: number;
  komisi: number;
  dicairkan: number;
  tunai_di_venue: number;
  jumlah_pembayaran: number;
  pencairan: {
    id: string;
    jumlah: number;
    status: 'menunggu' | 'diproses' | 'dicairkan';
    dibuat_pada: string;
    dicairkan_pada: string | null;
  } | null;
}

export function ambilPencairan(dari: string, sampai: string) {
  return rpc<BarisPencairan[]>('admin_pencairan', { p_dari: dari, p_sampai: sampai });
}
