import 'server-only';
import type { StatusBookingWa } from '@/lib/booking-wa';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Akun pemain opsional (PRD F-12). Semua lewat RPC `pemain_*` dengan sesi pengguna. */

export interface ProfilPemain {
  nama: string;
  email: string;
  /** Nomor WA tertaut, format 62…, atau null. */
  no_wa: string | null;
}

export interface BookingSaya {
  kode: string;
  akses_token: string;
  status: StatusBookingWa;
  tanggal: string;
  jam_mulai: number;
  durasi: number;
  total: number;
  venue: string;
  venue_slug: string;
  lapangan: string;
  dibuat_pada: string;
}

export async function ambilProfilPemain(): Promise<ProfilPemain> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('pemain_profil');
  if (error) throw new Error(error.details || 'Profil tidak bisa dimuat.');
  return data as unknown as ProfilPemain;
}

export async function ambilBookingSaya(): Promise<BookingSaya[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('pemain_booking_saya');
  if (error) throw new Error(error.details || 'Riwayat booking tidak bisa dimuat.');
  return (data ?? []) as unknown as BookingSaya[];
}

/** Galat RPC: `kode` = pesan Postgres (mis. WA_SUDAH_DITAUTKAN), `detail` = teks untuk pengguna. */
export class GalatAkun extends Error {
  constructor(
    readonly kode: string,
    readonly detail: string | null,
  ) {
    super(kode);
  }
}

function galat(error: { message: string; details?: string | null }): GalatAkun {
  return new GalatAkun(error.message, error.details ?? null);
}

/** Buat kode verifikasi WA (service role; pemanggil sudah memastikan sesi pemain). */
export async function buatKodeWa(userId: string, noWa: string): Promise<{ kode: string; no_wa: string }> {
  const { data, error } = await createSupabaseAdminClient().rpc('pemain_minta_kode_wa', {
    p_user: userId,
    p_no_wa: noWa.slice(0, 30),
  });
  if (error) throw galat(error);
  const baris = data?.[0];
  if (!baris) throw new GalatAkun('GAGAL', null);
  return baris;
}

export type HasilTautkan = { ok: true; jumlah_booking: number } | { ok: false; sisa_percobaan: number };

export async function tautkanWa(kode: string): Promise<HasilTautkan> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('pemain_tautkan_wa', { p_kode: kode });
  if (error) throw galat(error);
  return data as unknown as HasilTautkan;
}

export async function lepasWa(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc('pemain_lepas_wa');
  if (error) throw galat(error);
}

export async function ubahNamaPemain(userId: string, nama: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('profiles').update({ nama }).eq('id', userId);
  if (error) throw galat(error);
}
