'use server';

import { headers } from 'next/headers';
import { validasiPengajuanVenue, type InputPengajuanVenue } from '@/lib/pengajuan-venue';
import {
  BookingWaError,
  cekBatasPermintaan,
  verifikasiTurnstile,
} from '@/lib/store/booking-wa-server';
import { kirimPengajuanVenue } from '@/lib/store/pengajuan-venue-server';

export type HasilPengajuan = { ok: true } | { ok: false; kode: string; pesan: string };

/** Kirim pengajuan venue: rate limit per IP (di-hash), Turnstile, validasi, lalu simpan. */
export async function ajukanVenueAction(
  form: InputPengajuanVenue & { turnstileToken: string | null },
): Promise<HasilPengajuan> {
  try {
    const hasil = validasiPengajuanVenue(form);
    if (!hasil.ok) return { ok: false, kode: 'TIDAK_VALID', pesan: hasil.pesan };

    const h = await headers();
    const ip =
      h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip')?.trim() || 'tanpa-ip';
    await cekBatasPermintaan('pengajuanVenue', ip);
    const token = typeof form.turnstileToken === 'string' ? form.turnstileToken.slice(0, 4096) : '';
    await verifikasiTurnstile(token || null, ip);

    await kirimPengajuanVenue(hasil.data);
    return { ok: true };
  } catch (err) {
    if (err instanceof BookingWaError) return { ok: false, kode: err.kode, pesan: err.message };
    console.error('[pengajuan-venue] aksi gagal:', err);
    return { ok: false, kode: 'GAGAL', pesan: 'Terjadi gangguan. Coba lagi sebentar lagi.' };
  }
}
