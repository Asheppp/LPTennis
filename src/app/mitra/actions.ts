'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { ambilProfilSesi } from '@/lib/auth/sesi';
import { kirimETiket } from '@/lib/notifikasi/e-tiket';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Server action Dashboard Mitra. Semua akses memakai sesi pengguna, jadi RLS + RPC yang
 * memeriksa keanggotaan venue tetap menjadi penjaga utama. */

export type HasilAksi<T = object> =
  ({ ok: true } & T) | { ok: false; kode: string; pesan: string; jamBentrok?: string | null };

const PESAN: Record<string, string> = {
  TIDAK_BERHAK: 'Akun ini bukan pengelola venue tersebut.',
  BOOKING_TIDAK_DITEMUKAN: 'Booking tidak ditemukan atau bukan milik venue Anda.',
  VENUE_TIDAK_DITEMUKAN: 'Venue tidak ditemukan.',
  LAPANGAN_TIDAK_VALID: 'Lapangan tidak ditemukan.',
  TANGGAL_TIDAK_VALID: 'Tanggal tidak valid.',
  DURASI_TIDAK_VALID: 'Durasi main 1 sampai 4 jam.',
  JAM_DI_LUAR_JAM_BUKA: 'Jam main di luar jam buka venue.',
  JAM_SUDAH_LEWAT: 'Jam yang dipilih sudah lewat.',
  DATA_PEMESAN_TIDAK_VALID: 'Data pemesan belum lengkap atau nomor WhatsApp tidak valid.',
  HARGA_TIDAK_ADA: 'Harga jam ini belum diatur.',
  PEMBAYARAN_TIDAK_VALID: 'Data pembayaran tidak valid.',
  STATUS_TIDAK_SESUAI: 'Status booking tidak sesuai untuk aksi ini.',
  BATAL_LEWAT_ADMIN: 'Booking yang sudah lunas dibatalkan lewat WhatsApp ke admin.',
  ALASAN_WAJIB: 'Tulis alasan penolakan.',
  BUKAN_HARI_INI: 'Check-in hanya untuk booking hari ini.',
  BELUM_LUNAS: 'Booking belum lunas. Tandai lunas dulu di Antrian konfirmasi.',
  BUTUH_LOGIN: 'Sesi login habis. Masuk ulang.',
};

interface ErrorRpc {
  message: string;
  details?: string | null;
  hint?: string | null;
}

function gagal(err: unknown): {
  ok: false;
  kode: string;
  pesan: string;
  jamBentrok?: string | null;
} {
  const e = err as ErrorRpc;
  const kode = typeof e?.message === 'string' ? e.message : 'GAGAL';
  const dikenal = PESAN[kode];
  if (dikenal) {
    return {
      ok: false,
      kode,
      pesan: e.details ? e.details : dikenal,
      jamBentrok: kode === 'JAM_SUDAH_DIAMBIL' ? (e.hint ?? null) : null,
    };
  }
  console.error('[mitra] aksi gagal:', e?.message, e?.details ?? '');
  return { ok: false, kode: 'GAGAL', pesan: 'Terjadi gangguan. Coba lagi sebentar lagi.' };
}

function segarkan(slug?: string | null) {
  revalidatePath('/mitra');
  if (slug) revalidatePath(`/venue/${slug}`);
}

function angka(v: unknown, min: number, maks: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isInteger(n) || n < min || n > maks) throw new Error('ANGKA_TIDAK_VALID');
  return n;
}

function teks(v: unknown, maks = 200): string {
  return typeof v === 'string' ? v.trim().slice(0, maks) : '';
}

// Jadwal, walk-in, blokir ----------------------------------------------------------------------

export async function walkInAction(input: {
  courtId: string;
  tanggal: string;
  jamMulai: number;
  durasi: number;
  nama: string;
  noWa: string;
  metode: string;
  referensi: string;
  catatan: string;
}): Promise<HasilAksi<{ kode: string; total: number }>> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('mitra_walk_in', {
      p_court: teks(input.courtId, 64),
      p_tanggal: teks(input.tanggal, 10),
      p_jam_mulai: angka(input.jamMulai, 0, 23),
      p_durasi: angka(input.durasi, 1, 4),
      p_nama: teks(input.nama, 80),
      p_no_wa: teks(input.noWa, 32),
      p_metode: teks(input.metode, 16) || 'tunai',
      p_referensi: teks(input.referensi, 120) || undefined,
      p_catatan: teks(input.catatan, 200) || undefined,
    });
    if (error) return gagal(error);
    const baris = data?.[0];
    if (!baris) return { ok: false, kode: 'GAGAL', pesan: 'Booking walk-in tidak tersimpan.' };
    segarkan();
    return { ok: true, kode: baris.kode ?? '', total: baris.total ?? 0 };
  } catch (err) {
    return gagal(err);
  }
}

export async function blokirSlotAction(input: {
  courtId: string;
  tanggal: string;
  jamMulai: number;
  jamSelesai: number;
  alasan: string;
}): Promise<HasilAksi> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { error } = await supabase.from('slot_blocks').insert({
      court_id: teks(input.courtId, 64),
      tanggal: teks(input.tanggal, 10),
      jam_mulai: angka(input.jamMulai, 0, 23),
      jam_selesai: angka(input.jamSelesai, 1, 24),
      alasan: teks(input.alasan, 200) || null,
      dibuat_oleh: user?.id ?? null,
    });
    if (error) return gagal(error);
    segarkan();
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function hapusBlokirAction(id: string): Promise<HasilAksi> {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from('slot_blocks').delete().eq('id', teks(id, 64));
    if (error) return gagal(error);
    segarkan();
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function checkInAction(
  kode: string,
): Promise<HasilAksi<{ nama: string; jamMulai: number; sudahPernah: boolean }>> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('mitra_check_in', { p_kode: teks(kode, 16) });
    if (error) return gagal(error);
    const hasil = (data ?? {}) as {
      pemesan_nama?: string;
      jam_mulai?: number;
      sudah_pernah?: boolean;
    };
    segarkan();
    return {
      ok: true,
      nama: hasil.pemesan_nama ?? 'Pemesan',
      jamMulai: hasil.jam_mulai ?? 0,
      sudahPernah: Boolean(hasil.sudah_pernah),
    };
  } catch (err) {
    return gagal(err);
  }
}

// Antrian konfirmasi ---------------------------------------------------------------------------

export async function konfirmasiBookingAction(kode: string): Promise<HasilAksi<{ batas: string }>> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('confirm_booking', { p_kode: teks(kode, 16) });
    if (error) return gagal(error);
    segarkan();
    return { ok: true, batas: String(data ?? '') };
  } catch (err) {
    return gagal(err);
  }
}

/** Konfirmasi dengan bayar tunai di venue: jam ditahan sampai 30 menit setelah jam main. */
export async function konfirmasiTunaiAction(kode: string): Promise<HasilAksi<{ batas: string }>> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('confirm_booking_tunai', { p_kode: teks(kode, 16) });
    if (error) return gagal(error);
    segarkan();
    return { ok: true, batas: String(data ?? '') };
  } catch (err) {
    return gagal(err);
  }
}

export async function tandaiLunasAction(
  kode: string,
  metode: string,
  jumlah: number,
  referensi: string,
): Promise<HasilAksi<{ aksesToken: string; emailETiket: string | null }>> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('mark_paid', {
      p_kode: teks(kode, 16),
      p_metode: teks(metode, 16),
      p_jumlah: angka(jumlah, 1, 1_000_000_000),
      p_referensi: teks(referensi, 120) || undefined,
    });
    if (error) return gagal(error);
    const baris = data?.[0];
    segarkan();
    // E-tiket ke email pemesan lewat Notifier (simulasi). Gagal kirim tidak membatalkan pelunasan.
    const h = await headers();
    const origin = h.get('origin') ?? `https://${h.get('host') ?? 'localhost:3000'}`;
    const kirim = await kirimETiket(teks(kode, 16), origin);
    return { ok: true, aksesToken: baris?.akses_token ?? '', emailETiket: kirim?.tujuan ?? null };
  } catch (err) {
    return gagal(err);
  }
}

export async function tolakBookingAction(kode: string, alasan: string): Promise<HasilAksi> {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc('reject_booking', {
      p_kode: teks(kode, 16),
      p_alasan: teks(alasan, 200),
    });
    if (error) return gagal(error);
    segarkan();
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function perpanjangAction(
  kode: string,
  menit = 30,
): Promise<HasilAksi<{ batas: string }>> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc('extend_hold', {
      p_kode: teks(kode, 16),
      p_menit: angka(menit, 1, 120),
    });
    if (error) return gagal(error);
    segarkan();
    return { ok: true, batas: String(data ?? '') };
  } catch (err) {
    return gagal(err);
  }
}

// Lapangan & harga -----------------------------------------------------------------------------

export async function simpanLapanganAction(input: {
  id?: string;
  venueId: string;
  nama: string;
  permukaan: string;
  indoor: boolean;
  lampu: boolean;
  aktif: boolean;
}): Promise<HasilAksi> {
  try {
    const supabase = await createSupabaseServerClient();
    const nama = teks(input.nama, 80);
    if (nama.length < 2)
      return { ok: false, kode: 'VALIDASI', pesan: 'Nama lapangan minimal 2 karakter.' };
    const permukaan = ['hard_court', 'clay', 'rumput_sintetis'].includes(input.permukaan)
      ? input.permukaan
      : null;

    if (input.id) {
      const { error } = await supabase
        .from('courts')
        .update({ nama, permukaan, indoor: input.indoor, lampu: input.lampu, aktif: input.aktif })
        .eq('id', input.id)
        .eq('venue_id', input.venueId);
      if (error) return gagal(error);
    } else {
      const { data: terakhir } = await supabase
        .from('courts')
        .select('urutan')
        .eq('venue_id', input.venueId)
        .order('urutan', { ascending: false })
        .limit(1)
        .maybeSingle();
      const { error } = await supabase.from('courts').insert({
        venue_id: input.venueId,
        nama,
        permukaan,
        indoor: input.indoor,
        lampu: input.lampu,
        aktif: input.aktif,
        urutan: (terakhir?.urutan ?? 0) + 1,
      });
      if (error) return gagal(error);
    }
    segarkan();
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export interface BarisHarga {
  hari: string;
  jamMulai: number;
  jamSelesai: number;
  hargaPerJam: number;
  primeTime: boolean;
}

export async function simpanHargaAction(courtId: string, baris: BarisHarga[]): Promise<HasilAksi> {
  try {
    const supabase = await createSupabaseServerClient();
    const bersih = baris.map((b) => ({
      court_id: teks(courtId, 64),
      hari: b.hari === 'weekend' ? 'weekend' : 'weekday',
      jam_mulai: angka(b.jamMulai, 0, 23),
      jam_selesai: angka(b.jamSelesai, 1, 24),
      harga_per_jam: angka(b.hargaPerJam, 0, 100_000_000),
      prime_time: Boolean(b.primeTime),
    }));
    for (const b of bersih) {
      if (b.jam_selesai <= b.jam_mulai) {
        return { ok: false, kode: 'VALIDASI', pesan: 'Jam selesai harus setelah jam mulai.' };
      }
    }

    const { error: errHapus } = await supabase.from('price_rules').delete().eq('court_id', courtId);
    if (errHapus) return gagal(errHapus);
    if (bersih.length > 0) {
      const { error } = await supabase.from('price_rules').insert(bersih);
      if (error) return gagal(error);
    }
    segarkan();
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

// Profil venue & foto --------------------------------------------------------------------------

export async function simpanProfilAction(input: {
  venueId: string;
  nama: string;
  kecamatan: string;
  alamat: string;
  kodePos: string;
  lat: number;
  lng: number;
  jamBuka: number;
  jamTutup: number;
  jamLampu: string;
  parkirMobil: number;
  parkirMotor: number;
  parkirCatatan: string;
  aturan: string;
  catatan: string;
  batasRescheduleJam: number;
  kebijakanRefund: string;
  waBooking: string;
}): Promise<HasilAksi> {
  try {
    const supabase = await createSupabaseServerClient();
    const nama = teks(input.nama, 120);
    const alamat = teks(input.alamat, 300);
    const kecamatan = teks(input.kecamatan, 80);
    if (nama.length < 2)
      return { ok: false, kode: 'VALIDASI', pesan: 'Nama venue minimal 2 karakter.' };
    if (alamat.length < 5) return { ok: false, kode: 'VALIDASI', pesan: 'Alamat wajib diisi.' };

    const { error } = await supabase
      .from('venues')
      .update({
        nama,
        kecamatan,
        alamat,
        kode_pos: teks(input.kodePos, 10) || null,
        lat: Number(input.lat),
        lng: Number(input.lng),
        jam_buka: angka(input.jamBuka, 0, 23),
        jam_tutup: angka(input.jamTutup, 1, 24),
        jam_lampu: teks(input.jamLampu, 60) || null,
        parkir_mobil: angka(input.parkirMobil, 0, 9999),
        parkir_motor: angka(input.parkirMotor, 0, 9999),
        parkir_catatan: teks(input.parkirCatatan, 200) || null,
        aturan: input.aturan
          .split('\n')
          .map((a) => a.trim())
          .filter(Boolean)
          .slice(0, 20),
        catatan: teks(input.catatan, 500) || null,
        batas_reschedule_jam: angka(input.batasRescheduleJam, 0, 168),
        kebijakan_refund: teks(input.kebijakanRefund, 500) || null,
      })
      .eq('id', input.venueId);
    if (error) return gagal(error);

    const wa = teks(input.waBooking, 20).replace(/[^0-9]/g, '');
    const { error: errKontak } = await supabase
      .from('venue_contacts')
      .update({ wa_booking: wa || null })
      .eq('venue_id', input.venueId);
    if (errKontak) return gagal(errKontak);

    segarkan();
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function simpanFasilitasAction(
  venueId: string,
  fasilitas: string[],
): Promise<HasilAksi> {
  try {
    const supabase = await createSupabaseServerClient();
    const bersih = [...new Set(fasilitas.map((f) => teks(f, 60)).filter(Boolean))].slice(0, 30);
    const { error: errHapus } = await supabase
      .from('venue_facilities')
      .delete()
      .eq('venue_id', venueId);
    if (errHapus) return gagal(errHapus);
    if (bersih.length > 0) {
      const { error } = await supabase
        .from('venue_facilities')
        .insert(bersih.map((f) => ({ venue_id: venueId, facility_slug: f })));
      if (error) return gagal(error);
    }
    segarkan();
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function unggahFotoAction(formData: FormData): Promise<HasilAksi<{ id: string }>> {
  try {
    const venueId = teks(formData.get('venueId'), 64);
    const slug = teks(formData.get('slug'), 120);
    const alt = teks(formData.get('alt'), 160);
    const kategori = ['lapangan', 'parkir', 'ruang_ganti', 'lainnya'].includes(
      teks(formData.get('kategori'), 20),
    )
      ? teks(formData.get('kategori'), 20)
      : 'lainnya';
    const file = formData.get('file');

    if (!venueId || !slug || !/^[a-z0-9-]+$/.test(slug)) {
      return { ok: false, kode: 'VALIDASI', pesan: 'Venue tidak valid.' };
    }
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, kode: 'VALIDASI', pesan: 'Pilih foto dulu.' };
    }
    if (file.size > 5 * 1024 * 1024) {
      return { ok: false, kode: 'VALIDASI', pesan: 'Ukuran foto maksimal 5 MB.' };
    }
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) {
      return { ok: false, kode: 'VALIDASI', pesan: 'Format foto harus JPG, PNG, WebP, atau AVIF.' };
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, kode: 'BUTUH_LOGIN', pesan: PESAN.BUTUH_LOGIN! };

    const ekstensi =
      file.type === 'image/png'
        ? 'png'
        : file.type === 'image/webp'
          ? 'webp'
          : file.type === 'image/avif'
            ? 'avif'
            : 'jpg';
    const path = `${slug}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ekstensi}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const { error: errUnggah } = await supabase.storage
      .from('venue-photos')
      .upload(path, bytes, { contentType: file.type, upsert: false });
    if (errUnggah) {
      console.error('[mitra] unggah foto gagal:', errUnggah.message);
      return {
        ok: false,
        kode: 'UNGGAH_GAGAL',
        pesan: 'Foto gagal diunggah. Pastikan akun ini pengelola venue tersebut.',
      };
    }

    const { data: terakhir } = await supabase
      .from('venue_photos')
      .select('urutan')
      .eq('venue_id', venueId)
      .order('urutan', { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data, error } = await supabase
      .from('venue_photos')
      .insert({
        venue_id: venueId,
        storage_path: path,
        alt: alt || 'Foto venue',
        kategori,
        urutan: (terakhir?.urutan ?? 0) + 1,
      })
      .select('id')
      .single();
    if (error) {
      await supabase.storage.from('venue-photos').remove([path]);
      return gagal(error);
    }

    segarkan(slug);
    return { ok: true, id: data.id };
  } catch (err) {
    return gagal(err);
  }
}

export async function hapusFotoAction(id: string, path: string): Promise<HasilAksi> {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from('venue_photos').delete().eq('id', id);
    if (error) return gagal(error);
    if (path && !path.startsWith('/')) {
      await supabase.storage.from('venue-photos').remove([path]);
    }
    segarkan();
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function ubahUrutanFotoAction(id: string, urutan: number): Promise<HasilAksi> {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from('venue_photos')
      .update({ urutan: angka(urutan, 1, 99) })
      .eq('id', id);
    if (error) return gagal(error);
    segarkan();
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

/** Dipakai halaman untuk memastikan sesi masih ada sebelum mengirim aksi. */
export async function adaSesi(): Promise<boolean> {
  return (await ambilProfilSesi()) !== null;
}
