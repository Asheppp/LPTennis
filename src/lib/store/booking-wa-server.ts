import 'server-only';
import { createHash } from 'node:crypto';
import type { BookingPublik, StatusBookingWa } from '@/lib/booking-wa';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { DemoError } from './errors';

/**
 * Booking lewat WhatsApp di server (PROMPT-BOOKING-WA bagian 3). RPC pemain hanya bisa dipanggil
 * dengan secret key (migrasi `rpc_pemain_lewat_server`), jadi semuanya lewat modul ini dan
 * dipanggil dari server action setelah Turnstile dan rate limit.
 */

/** Error booking dengan kode dari database (mis. JAM_SUDAH_DIAMBIL). */
export class BookingWaError extends DemoError {
  constructor(
    readonly kode: string,
    message: string,
    /** Jam yang bentrok, mis. "19.00, 20.00" (hanya untuk JAM_SUDAH_DIAMBIL). */
    readonly jamBentrok: string | null = null,
  ) {
    super(message);
    this.name = 'BookingWaError';
  }
}

const PESAN_KODE: Record<string, string> = {
  JAM_SUDAH_DIAMBIL: 'Jam ini baru saja diambil orang lain. Pilih jam lain, ya.',
  VENUE_TIDAK_BISA_BOOKING: 'Venue ini belum menerima booking online.',
  LAPANGAN_TIDAK_VALID: 'Lapangan tidak ditemukan. Muat ulang halaman lalu coba lagi.',
  TANGGAL_TIDAK_VALID: 'Pilih tanggal hari ini sampai 6 hari ke depan.',
  DURASI_TIDAK_VALID: 'Durasi main 1 sampai 4 jam.',
  JAM_DI_LUAR_JAM_BUKA: 'Jam main di luar jam buka venue.',
  JAM_SUDAH_LEWAT: 'Jam mulai sudah lewat. Pilih jam berikutnya.',
  DATA_PEMESAN_TIDAK_VALID: 'Data pemesan belum benar.',
  BATAS_BOOKING:
    'Masih ada 2 booking yang belum lunas. Selesaikan atau batalkan dulu lewat Cek pesanan.',
  HARGA_TIDAK_ADA: 'Harga jam ini belum diatur pengelola.',
  TAMBAHAN_TIDAK_VALID: 'Pilihan tambahan tidak valid.',
  BOOKING_TIDAK_DITEMUKAN: 'Kode booking dan nomor WhatsApp tidak cocok.',
  BATAL_LEWAT_ADMIN: 'Booking yang sudah lunas dibatalkan lewat WhatsApp ke admin.',
  STATUS_TIDAK_SESUAI: 'Booking ini sudah tidak aktif.',
};

const KODE_DENGAN_DETAIL = new Set([
  'DATA_PEMESAN_TIDAK_VALID',
  'JAM_DI_LUAR_JAM_BUKA',
  'HARGA_TIDAK_ADA',
  'JAM_SUDAH_DIAMBIL',
]);

function errorDariRpc(error: { message: string; details?: string | null; hint?: string | null }) {
  const kode = error.message;
  const dikenal = PESAN_KODE[kode];
  if (!dikenal) {
    // Error teknis (jaringan, izin, dsb.): jangan tampilkan pesan mentah ke pengguna.
    console.error('[booking-wa] RPC gagal:', error.message, error.details ?? '');
    return new BookingWaError('GAGAL', 'Terjadi gangguan. Coba lagi sebentar lagi.');
  }
  const pesan = KODE_DENGAN_DETAIL.has(kode) && error.details ? error.details : dikenal;
  return new BookingWaError(kode, pesan, kode === 'JAM_SUDAH_DIAMBIL' ? error.hint || null : null);
}

export function bookingOnlineAktif(): boolean {
  return Boolean(getSupabasePublicEnv() && process.env.SUPABASE_SECRET_KEY?.trim());
}

function db() {
  if (!bookingOnlineAktif()) {
    throw new BookingWaError('NONAKTIF', 'Booking online belum aktif (mode prototipe).');
  }
  return createSupabaseAdminClient();
}

// Rate limit -----------------------------------------------------------------------------------

/** Hash satu arah dari aksi + IP; IP mentah tidak pernah disimpan. */
function kunciBatas(aksi: string, ip: string): string {
  const garam = process.env.SUPABASE_SECRET_KEY ?? '';
  return createHash('sha256').update(`${aksi}|${ip}|${garam}`).digest('hex');
}

export const BATAS = {
  booking: { batas: 6, jendelaDetik: 600 },
  cekPesanan: { batas: 12, jendelaDetik: 600 },
  batal: { batas: 6, jendelaDetik: 600 },
  status: { batas: 120, jendelaDetik: 600 },
  bukaWa: { batas: 30, jendelaDetik: 600 },
  pengajuanVenue: { batas: 3, jendelaDetik: 3600 },
  kodeWa: { batas: 6, jendelaDetik: 600 },
  masukEmail: { batas: 5, jendelaDetik: 600 },
} as const;

export async function cekBatasPermintaan(aksi: keyof typeof BATAS, ip: string): Promise<void> {
  const { batas, jendelaDetik } = BATAS[aksi];
  const { data, error } = await db().rpc('cek_batas_permintaan', {
    p_kunci: kunciBatas(aksi, ip),
    p_batas: batas,
    p_jendela_detik: jendelaDetik,
  });
  if (error) throw errorDariRpc(error);
  if (data === false) {
    throw new BookingWaError(
      'TERLALU_SERING',
      'Terlalu banyak percobaan dalam waktu singkat. Tunggu beberapa menit lalu coba lagi.',
    );
  }
}

// Turnstile ------------------------------------------------------------------------------------

/** Kunci uji resmi Cloudflare (selalu lolos) dipakai bila env belum diisi, lihat README. */
export const TURNSTILE_SECRET_UJI = '1x0000000000000000000000000000000AA';

export async function verifikasiTurnstile(token: string | null, ip: string): Promise<void> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim() || TURNSTILE_SECRET_UJI;
  if (!token) {
    throw new BookingWaError('TURNSTILE', 'Tunggu pemeriksaan keamanan selesai, lalu coba lagi.');
  }
  const body = new URLSearchParams({ secret, response: token });
  if (ip && ip !== 'tanpa-ip') body.set('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    const hasil = (await res.json()) as { success?: boolean };
    if (hasil.success) return;
  } catch (err) {
    console.error('[booking-wa] Turnstile tidak bisa dihubungi:', err);
  }
  throw new BookingWaError(
    'TURNSTILE',
    'Pemeriksaan keamanan gagal. Muat ulang halaman lalu coba lagi.',
  );
}

// RPC ------------------------------------------------------------------------------------------

export interface InputBooking {
  venueId: string;
  courtId: string;
  tanggal: string;
  jamMulai: number;
  durasi: number;
  nama: string;
  noWa: string;
  email: string | null;
  tambahan: Array<{ addonId: string; qty: number }>;
  visitorId?: string | null;
  sessionId?: string | null;
}

export interface HasilBooking {
  kode: string;
  aksesToken: string;
  ditahanSampai: string;
  total: number;
}

export async function ajukanBooking(input: InputBooking): Promise<HasilBooking> {
  const { data, error } = await db().rpc('create_booking', {
    p_venue: input.venueId,
    p_court: input.courtId,
    p_tanggal: input.tanggal,
    p_jam_mulai: input.jamMulai,
    p_durasi: input.durasi,
    p_nama: input.nama,
    p_no_wa: input.noWa,
    p_email: input.email ?? undefined,
    p_addons: input.tambahan
      .filter((t) => t.qty > 0)
      .map((t) => ({ addon_id: t.addonId, qty: t.qty })),
    p_visitor_id: input.visitorId ?? undefined,
    p_session_id: input.sessionId ?? undefined,
  });
  if (error) throw errorDariRpc(error);
  const baris = data?.[0];
  if (!baris) throw new BookingWaError('GAGAL', 'Booking tidak tersimpan. Coba lagi.');
  return {
    kode: baris.kode,
    aksesToken: baris.akses_token,
    ditahanSampai: baris.ditahan_sampai,
    total: baris.total,
  };
}

interface BookingPublikMentah {
  kode: string;
  akses_token: string;
  status: StatusBookingWa;
  tanggal: string;
  jam_mulai: number;
  durasi_jam: number;
  total: number;
  ditahan_sampai: string | null;
  bayar_di_tempat?: boolean;
  wa_dibuka_pada: string | null;
  dibuat_pada: string;
  check_in_pada: string | null;
  alasan_batal: string | null;
  venue: { nama: string; slug: string; alamat: string; kecamatan: string; aturan: string[] | null };
  lapangan: { nama: string; permukaan: string | null; indoor: boolean };
  tambahan: Array<{ nama: string; qty: number; harga_satuan: number }>;
  pemesan: { nama: string | null; no_wa_samaran: string | null };
  wa_tujuan: string | null;
  template_konfirmasi: string | null;
}

/** Kode + (token akses atau nomor WA). Null bila tidak cocok. */
export async function ambilBookingPublik(
  kode: string,
  tokenAtauWa: string,
): Promise<BookingPublik | null> {
  if (!kode.trim() || !tokenAtauWa.trim()) return null;
  const { data, error } = await db().rpc('get_booking_public', {
    p_kode: kode,
    p_token_or_wa: tokenAtauWa,
  });
  if (error) throw errorDariRpc(error);
  if (!data) return null;
  const b = data as unknown as BookingPublikMentah;
  return {
    kode: b.kode,
    aksesToken: b.akses_token,
    status: b.status,
    tanggal: b.tanggal,
    jamMulai: b.jam_mulai,
    durasiJam: b.durasi_jam,
    total: b.total,
    ditahanSampai: b.ditahan_sampai,
    bayarDiTempat: b.bayar_di_tempat ?? false,
    waDibukaPada: b.wa_dibuka_pada,
    dibuatPada: b.dibuat_pada,
    checkInPada: b.check_in_pada,
    alasanBatal: b.alasan_batal,
    venue: { ...b.venue, aturan: b.venue.aturan ?? [] },
    lapangan: b.lapangan,
    tambahan: b.tambahan.map((t) => ({ nama: t.nama, qty: t.qty, hargaSatuan: t.harga_satuan })),
    pemesan: { nama: b.pemesan.nama, noWaSamaran: b.pemesan.no_wa_samaran },
    waTujuan: b.wa_tujuan,
    templateKonfirmasi: b.template_konfirmasi,
  };
}

export async function tandaiWaDibuka(kode: string, token: string): Promise<void> {
  const { error } = await db().rpc('mark_wa_opened', { p_kode: kode, p_token: token });
  if (error) throw errorDariRpc(error);
}

export async function batalkanBooking(kode: string, noWa: string): Promise<void> {
  const { error } = await db().rpc('cancel_booking', { p_kode: kode, p_no_wa: noWa });
  if (error) throw errorDariRpc(error);
}
