'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import type { BookingPublik } from '@/lib/booking-wa';
import {
  ajukanBooking,
  ambilBookingPublik,
  batalkanBooking,
  BookingWaError,
  cekBatasPermintaan,
  tandaiWaDibuka,
  verifikasiTurnstile,
  type InputBooking,
} from '@/lib/store/booking-wa-server';

/**
 * Server action booking lewat WhatsApp. Setiap aksi pemain melewati rate limit (per IP, di-hash),
 * dan pengajuan booking juga melewati Cloudflare Turnstile.
 */

export type HasilAksi<T> =
  ({ ok: true } & T) | { ok: false; kode: string; pesan: string; jamBentrok?: string | null };

async function ipPengunjung(): Promise<string> {
  const h = await headers();
  return (
    h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip')?.trim() || 'tanpa-ip'
  );
}

function gagal(err: unknown): {
  ok: false;
  kode: string;
  pesan: string;
  jamBentrok?: string | null;
} {
  if (err instanceof BookingWaError) {
    return { ok: false, kode: err.kode, pesan: err.message, jamBentrok: err.jamBentrok };
  }
  console.error('[booking-wa] aksi gagal:', err);
  return { ok: false, kode: 'GAGAL', pesan: 'Terjadi gangguan. Coba lagi sebentar lagi.' };
}

function teks(v: unknown, maks = 200): string {
  return typeof v === 'string' ? v.slice(0, maks) : '';
}

function bulat(v: unknown): number {
  return typeof v === 'number' && Number.isInteger(v) ? v : Number.NaN;
}

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function uuidAtauNull(v: unknown): string | null {
  const nilai = teks(v, 36);
  return POLA_UUID.test(nilai) ? nilai : null;
}

export interface FormBooking {
  venueId: string;
  venueSlug: string;
  courtId: string;
  tanggal: string;
  jamMulai: number;
  durasi: number;
  nama: string;
  noWa: string;
  email: string;
  setuju: boolean;
  tambahan: Array<{ addonId: string; qty: number }>;
  turnstileToken: string | null;
  visitorId?: string | null;
  sessionId?: string | null;
}

export async function ajukanBookingAction(
  form: FormBooking,
): Promise<HasilAksi<{ kode: string; aksesToken: string }>> {
  try {
    if (form?.setuju !== true) {
      return {
        ok: false,
        kode: 'PERSETUJUAN',
        pesan: 'Centang persetujuan penggunaan data untuk memproses booking.',
      };
    }
    const ip = await ipPengunjung();
    await cekBatasPermintaan('booking', ip);
    await verifikasiTurnstile(teks(form.turnstileToken, 4096) || null, ip);

    const input: InputBooking = {
      venueId: teks(form.venueId, 64),
      courtId: teks(form.courtId, 64),
      tanggal: teks(form.tanggal, 10),
      jamMulai: bulat(form.jamMulai),
      durasi: bulat(form.durasi),
      nama: teks(form.nama, 80),
      noWa: teks(form.noWa, 32),
      email: teks(form.email, 120).trim() || null,
      tambahan: Array.isArray(form.tambahan)
        ? form.tambahan
            .slice(0, 20)
            .map((t) => ({ addonId: teks(t?.addonId, 64), qty: bulat(t?.qty) }))
        : [],
      visitorId: uuidAtauNull(form.visitorId),
      sessionId: uuidAtauNull(form.sessionId),
    };
    const hasil = await ajukanBooking(input);
    // Halaman venue (ISR) ikut diperbarui supaya jam ini tampil terisi bagi pengunjung lain.
    const slug = teks(form.venueSlug, 120);
    if (/^[a-z0-9-]+$/.test(slug)) revalidatePath(`/venue/${slug}`);
    return { ok: true, kode: hasil.kode, aksesToken: hasil.aksesToken };
  } catch (err) {
    return gagal(err);
  }
}

/** Status terbaru untuk halaman konfirmasi (polling). */
export async function statusBookingAction(
  kode: string,
  token: string,
): Promise<HasilAksi<{ booking: BookingPublik }>> {
  try {
    await cekBatasPermintaan('status', await ipPengunjung());
    const booking = await ambilBookingPublik(teks(kode, 16), teks(token, 128));
    if (!booking)
      return { ok: false, kode: 'BOOKING_TIDAK_DITEMUKAN', pesan: 'Booking tidak ditemukan.' };
    return { ok: true, booking };
  } catch (err) {
    return gagal(err);
  }
}

export async function bukaWaAction(kode: string, token: string): Promise<HasilAksi<object>> {
  try {
    await cekBatasPermintaan('bukaWa', await ipPengunjung());
    await tandaiWaDibuka(teks(kode, 16), teks(token, 128));
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function cekPesananAction(
  kode: string,
  noWa: string,
): Promise<HasilAksi<{ booking: BookingPublik }>> {
  try {
    await cekBatasPermintaan('cekPesanan', await ipPengunjung());
    const booking = await ambilBookingPublik(teks(kode, 16), teks(noWa, 32));
    if (!booking) {
      return {
        ok: false,
        kode: 'BOOKING_TIDAK_DITEMUKAN',
        pesan: 'Kode booking dan nomor WhatsApp tidak cocok. Periksa lagi, ya.',
      };
    }
    return { ok: true, booking };
  } catch (err) {
    return gagal(err);
  }
}

export async function batalkanBookingAction(
  kode: string,
  noWa: string,
): Promise<HasilAksi<{ booking: BookingPublik | null }>> {
  try {
    await cekBatasPermintaan('batal', await ipPengunjung());
    await batalkanBooking(teks(kode, 16), teks(noWa, 32));
    const booking = await ambilBookingPublik(teks(kode, 16), teks(noWa, 32));
    if (booking) revalidatePath(`/venue/${booking.venue.slug}`);
    return { ok: true, booking };
  } catch (err) {
    return gagal(err);
  }
}
