'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { ambilProfilSesi } from '@/lib/auth/sesi';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Server action panel admin (Tahap 6). Semua tulis memakai sesi admin yang sedang masuk, jadi
 * RPC `admin_*` (cek `is_admin`) dan RLS tetap menjadi penjaga utama; trigger audit mencatat
 * perubahannya. Klien secret key hanya dipakai untuk mengirim undangan email (Auth Admin API).
 */

export type HasilAdmin<T = object> = ({ ok: true } & T) | { ok: false; pesan: string };

interface ErrorRpc {
  message?: string;
  details?: string | null;
}

function gagal(err: unknown, cadangan = 'Terjadi gangguan. Coba lagi sebentar lagi.'): {
  ok: false;
  pesan: string;
} {
  const e = err as ErrorRpc;
  // Fungsi admin_* selalu mengisi `detail` dengan kalimat untuk pengguna.
  if (e?.details) return { ok: false, pesan: e.details };
  console.error('[admin] aksi gagal:', e?.message ?? err);
  return { ok: false, pesan: cadangan };
}

async function sesiAdmin() {
  const profil = await ambilProfilSesi();
  if (!profil || profil.peran !== 'admin' || !profil.aktif) {
    throw Object.assign(new Error('TIDAK_BERHAK'), {
      details: 'Sesi admin habis atau akun ini bukan admin. Masuk ulang.',
    });
  }
  return { profil, supabase: await createSupabaseServerClient() };
}

async function panggil(nama: string, args: Record<string, unknown>): Promise<unknown> {
  const { supabase } = await sesiAdmin();
  const { data, error } = await (
    supabase.rpc as unknown as (
      n: string,
      a: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: ErrorRpc | null }>
  )(nama, args);
  if (error) throw error;
  return data;
}

function teks(v: unknown, maks = 500): string {
  return typeof v === 'string' ? v.trim().slice(0, maks) : '';
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function wajibUuid(v: unknown): string {
  if (typeof v !== 'string' || !UUID.test(v)) {
    throw Object.assign(new Error('ID_TIDAK_VALID'), { details: 'Data tidak dikenal.' });
  }
  return v;
}

// Pemesan ---------------------------------------------------------------------------------------

/** Tampilkan WA dan email lengkap; tercatat di log sebagai `lihat_data_pribadi`. */
export async function lihatKontakAction(
  id: string,
): Promise<HasilAdmin<{ noWa: string | null; email: string | null }>> {
  try {
    const data = (await panggil('admin_lihat_kontak', { p_id: wajibUuid(id) })) as {
      no_wa: string | null;
      email: string | null;
    };
    return { ok: true, noWa: data.no_wa, email: data.email };
  } catch (err) {
    return gagal(err);
  }
}

export async function hapusDataPemesanAction(id: string, alasan: string): Promise<HasilAdmin> {
  try {
    await panggil('admin_hapus_data_pemesan', { p_id: wajibUuid(id), p_alasan: teks(alasan) });
    revalidatePath('/admin/pemesan', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

// Booking, pembayaran, refund -------------------------------------------------------------------

export async function batalkanBookingAction(kode: string, alasan: string): Promise<HasilAdmin> {
  try {
    await panggil('admin_cancel_booking', { p_kode: teks(kode, 40), p_alasan: teks(alasan) });
    revalidatePath('/admin', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function checkInAdminAction(kode: string): Promise<HasilAdmin> {
  try {
    await panggil('mitra_check_in', { p_kode: teks(kode, 40) });
    revalidatePath('/admin', 'layout');
    return { ok: true };
  } catch (err) {
    const e = err as ErrorRpc;
    const pesan: Record<string, string> = {
      BUKAN_HARI_INI: 'Check-in hanya untuk booking hari ini.',
      BELUM_LUNAS: 'Booking belum lunas.',
      STATUS_TIDAK_SESUAI: 'Status booking tidak sesuai untuk check-in.',
    };
    const dikenal = e?.message ? pesan[e.message] : undefined;
    if (dikenal) return { ok: false, pesan: dikenal };
    return gagal(err);
  }
}

/** Urutan argumen (kode, alasan, jumlah) mengikuti `DialogAksi` dengan kolom angka. */
export async function buatRefundAction(
  kode: string,
  alasan: string,
  jumlah: number,
): Promise<HasilAdmin> {
  try {
    if (!Number.isInteger(jumlah) || jumlah <= 0) {
      return { ok: false, pesan: 'Jumlah refund harus angka bulat lebih dari 0.' };
    }
    await panggil('admin_buat_refund', {
      p_kode: teks(kode, 40),
      p_jumlah: jumlah,
      p_alasan: teks(alasan),
    });
    revalidatePath('/admin', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function ubahRefundAction(
  id: string,
  status: 'diproses' | 'selesai' | 'ditolak',
): Promise<HasilAdmin> {
  try {
    await panggil('admin_ubah_refund', { p_id: wajibUuid(id), p_status: status });
    revalidatePath('/admin', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

// Venue -----------------------------------------------------------------------------------------

const STATUS_VENUE = ['mitra', 'info_saja', 'instansi', 'draf'] as const;

/** Ubah saklar venue (terverifikasi, bisa booking, status) lewat RLS admin. */
export async function ubahVenueAction(
  id: string,
  ubah: { terverifikasi?: boolean; bisa_booking?: boolean; status?: string },
): Promise<HasilAdmin> {
  try {
    const { supabase } = await sesiAdmin();
    const data: { terverifikasi?: boolean; bisa_booking?: boolean; status?: string } = {};
    if (typeof ubah.terverifikasi === 'boolean') data.terverifikasi = ubah.terverifikasi;
    if (typeof ubah.bisa_booking === 'boolean') data.bisa_booking = ubah.bisa_booking;
    if (ubah.status !== undefined) {
      if (!STATUS_VENUE.includes(ubah.status as (typeof STATUS_VENUE)[number])) {
        return { ok: false, pesan: 'Status venue tidak dikenal.' };
      }
      data.status = ubah.status;
    }
    if (!Object.keys(data).length) return { ok: true };
    const { data: hasil, error } = await supabase
      .from('venues')
      .update(data)
      .eq('id', wajibUuid(id))
      .select('slug')
      .maybeSingle();
    if (error) throw error;
    if (!hasil) return { ok: false, pesan: 'Venue tidak ditemukan.' };
    revalidatePath('/admin/venue');
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function simpanUnggulanAction(ids: string[]): Promise<HasilAdmin> {
  try {
    await panggil('admin_set_unggulan', { p_ids: ids.map(wajibUuid) });
    revalidatePath('/admin/venue');
    // Katalog publik (beranda) dimuat ulang supaya urutan unggulan baru langsung tampil.
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

// Pengajuan venue -------------------------------------------------------------------------------

async function asalSitus(): Promise<string> {
  const h = await headers();
  return h.get('origin') ?? `https://${h.get('host') ?? 'localhost:3000'}`;
}

/**
 * Undang email sebagai mitra venue: akun baru menerima email undangan Supabase (atur sandi di
 * /atur-sandi/); akun yang sudah ada cukup ditautkan ke venue. Mengembalikan keterangan untuk
 * toast.
 */
async function undangMitra(email: string, nama: string, venueId: string): Promise<string> {
  const { supabase } = await sesiAdmin();
  const surel = email.trim().toLowerCase();

  // Cari akun yang sudah ada lewat RPC admin (membaca auth.users di server database).
  const { data: akun, error: errAkun } = await supabase.rpc('admin_akun');
  if (errAkun) throw errAkun;
  const ada = ((akun ?? []) as unknown as Array<{ id: string; email: string }>).find(
    (a) => a.email?.toLowerCase() === surel,
  );

  let userId = ada?.id;
  let keterangan = 'Akun yang sudah ada ditautkan ke venue.';
  if (!userId) {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.auth.admin.inviteUserByEmail(surel, {
      redirectTo: `${await asalSitus()}/atur-sandi/`,
      data: { nama },
    });
    if (error || !data.user) {
      console.error('[admin] undangan gagal:', error?.message);
      throw Object.assign(new Error('UNDANGAN_GAGAL'), {
        details:
          'Venue draf sudah dibuat, tetapi email undangan gagal dikirim. Undang ulang dari halaman Akun & mitra.',
      });
    }
    userId = data.user.id;
    keterangan = 'Email undangan dikirim ke pemilik.';
  }

  const { error } = await supabase.rpc('admin_atur_venue_akun', {
    p_user: userId,
    p_venue: venueId,
    p_tambah: true,
  });
  if (error) throw error;
  return keterangan;
}

export async function setujuiPengajuanAction(
  id: string,
): Promise<HasilAdmin<{ slug: string; venueId: string; keterangan: string }>> {
  try {
    const hasil = (await panggil('admin_setujui_pengajuan', { p_id: wajibUuid(id) })) as {
      venue_id: string;
      slug: string;
      email: string;
      nama_pemilik: string;
    };
    revalidatePath('/admin', 'layout');
    let keterangan: string;
    try {
      keterangan = await undangMitra(hasil.email, hasil.nama_pemilik, hasil.venue_id);
    } catch (err) {
      const r = gagal(err);
      return { ok: false, pesan: r.pesan };
    }
    return { ok: true, slug: hasil.slug, venueId: hasil.venue_id, keterangan };
  } catch (err) {
    return gagal(err);
  }
}

export async function tolakPengajuanAction(id: string, alasan: string): Promise<HasilAdmin> {
  try {
    await panggil('admin_tolak_pengajuan', { p_id: wajibUuid(id), p_alasan: teks(alasan) });
    revalidatePath('/admin', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

// Akun & mitra ----------------------------------------------------------------------------------

export async function ubahAkunAction(
  id: string,
  peran: 'pemain' | 'mitra' | 'admin' | 'pemantau',
  aktif: boolean,
): Promise<HasilAdmin> {
  try {
    await panggil('admin_ubah_akun', { p_id: wajibUuid(id), p_peran: peran, p_aktif: aktif });
    revalidatePath('/admin/akun');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function aturVenueAkunAction(
  userId: string,
  venueId: string,
  tambah: boolean,
): Promise<HasilAdmin> {
  try {
    await panggil('admin_atur_venue_akun', {
      p_user: wajibUuid(userId),
      p_venue: wajibUuid(venueId),
      p_tambah: tambah,
    });
    revalidatePath('/admin/akun');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

/** Undang akun mitra baru untuk satu venue dari halaman Akun & mitra. */
export async function undangMitraAction(
  email: string,
  nama: string,
  venueId: string,
): Promise<HasilAdmin<{ keterangan: string }>> {
  try {
    const surel = teks(email, 200).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(surel)) {
      return { ok: false, pesan: 'Format email belum benar.' };
    }
    const keterangan = await undangMitra(surel, teks(nama, 100), wajibUuid(venueId));
    revalidatePath('/admin/akun');
    return { ok: true, keterangan };
  } catch (err) {
    return gagal(err);
  }
}

// Pengaturan ------------------------------------------------------------------------------------

const KUNCI_TEKS = [
  'wa_admin',
  'instruksi_bayar',
  'template_wa_konfirmasi',
  'template_wa_bayar',
  'template_wa_tunai',
  'template_wa_pengingat',
  'template_wa_lunas',
  'template_wa_tolak',
  'template_wa_batal',
] as const;
const KUNCI_MENIT = {
  batas_konfirmasi_menit: [5, 24 * 60],
  batas_bayar_menit: [15, 48 * 60],
  batas_bayar_sebelum_main_menit: [0, 24 * 60],
} as const;

export async function simpanPengaturanAction(
  nilai: Record<string, string | number>,
): Promise<HasilAdmin> {
  try {
    const { supabase } = await sesiAdmin();
    const baris: Array<{ kunci: string; nilai: string | number }> = [];
    for (const [kunci, v] of Object.entries(nilai)) {
      if ((KUNCI_TEKS as readonly string[]).includes(kunci)) {
        const s = teks(v, 4000);
        if (kunci === 'wa_admin') {
          // Sama dengan private.normalisasi_wa: simpan berawalan 62.
          let angka = s.replace(/\D/g, '');
          if (angka.startsWith('0')) angka = `62${angka.slice(1)}`;
          else if (angka.startsWith('8')) angka = `62${angka}`;
          if (angka && !/^62[0-9]{8,13}$/.test(angka)) {
            return { ok: false, pesan: 'Nomor WhatsApp admin belum benar (contoh 0812xxxxxxxx).' };
          }
          baris.push({ kunci, nilai: angka });
        } else {
          if (!s) return { ok: false, pesan: 'Teks pengaturan tidak boleh kosong.' };
          baris.push({ kunci, nilai: s });
        }
      } else if (kunci in KUNCI_MENIT) {
        const [min, maks] = KUNCI_MENIT[kunci as keyof typeof KUNCI_MENIT];
        const n = Number(v);
        if (!Number.isInteger(n) || n < min || n > maks) {
          return { ok: false, pesan: `Batas waktu harus antara ${min} dan ${maks} menit.` };
        }
        baris.push({ kunci, nilai: n });
      }
    }
    if (!baris.length) return { ok: true };
    const { error } = await supabase.from('settings').upsert(baris, { onConflict: 'kunci' });
    if (error) throw error;
    revalidatePath('/admin', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

// Pencairan dana (Tahap 7) ----------------------------------------------------------------------

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

export async function buatPencairanAction(
  venueId: string,
  dari: string,
  sampai: string,
): Promise<HasilAdmin> {
  try {
    if (!POLA_TANGGAL.test(dari) || !POLA_TANGGAL.test(sampai)) {
      return { ok: false, pesan: 'Periode tidak valid.' };
    }
    await panggil('admin_buat_pencairan', { p_venue: wajibUuid(venueId), p_dari: dari, p_sampai: sampai });
    revalidatePath('/admin/pembayaran', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function ubahPencairanAction(
  id: string,
  status: 'diproses' | 'dicairkan',
): Promise<HasilAdmin> {
  try {
    await panggil('admin_ubah_pencairan', { p_id: wajibUuid(id), p_status: status });
    revalidatePath('/admin/pembayaran', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}
