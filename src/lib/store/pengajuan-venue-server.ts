import 'server-only';
import type { PengajuanVenueBersih } from '@/lib/pengajuan-venue';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { BookingWaError, bookingOnlineAktif } from './booking-wa-server';

/**
 * Pengajuan venue (/daftar-venue) ke tabel `venue_applications`. Tabel ini hanya bisa dibaca dan
 * diproses admin (RLS), jadi penulisan dari pengunjung lewat secret key di server action, setelah
 * Turnstile dan rate limit.
 */

/** `%`, `_`, dan `\` di pola ILIKE diperlakukan sebagai huruf biasa. */
function polaPersis(teks: string): string {
  return teks.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function kirimPengajuanVenue(data: PengajuanVenueBersih): Promise<void> {
  if (!bookingOnlineAktif()) {
    throw new BookingWaError('NONAKTIF', 'Pendaftaran online belum aktif (mode prototipe).');
  }
  const db = createSupabaseAdminClient();

  const { count, error: errDuplikat } = await db
    .from('venue_applications')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'menunggu')
    .ilike('nama_venue', polaPersis(data.namaVenue));
  if (errDuplikat) throw errorTeknis(errDuplikat);
  if ((count ?? 0) > 0) {
    throw new BookingWaError(
      'SUDAH_DIAJUKAN',
      'Venue ini sudah diajukan dan sedang ditinjau admin.',
    );
  }

  const { error } = await db.from('venue_applications').insert({
    nama_pemilik: data.namaPemilik,
    no_wa: data.noWa,
    email: data.email,
    nama_venue: data.namaVenue,
    kecamatan: data.kecamatan,
    alamat: data.alamat,
    jumlah_lapangan: data.jumlahLapangan,
  });
  if (error) throw errorTeknis(error);
}

function errorTeknis(error: { message: string }): BookingWaError {
  console.error('[pengajuan-venue] gagal:', error.message);
  return new BookingWaError('GAGAL', 'Terjadi gangguan. Coba lagi sebentar lagi.');
}
