'use client';

import { getSupabaseBrowserClient } from '@/lib/supabase/client';

/**
 * Verifikasi dua langkah (TOTP) di browser untuk admin (Tahap 7). Lapisan tipis di atas
 * `supabase.auth.mfa` supaya komponen tidak mengimpor klien Supabase langsung.
 */

export interface PendaftaranTotp {
  factorId: string;
  /** Gambar QR (data URI SVG) untuk dipindai aplikasi authenticator. */
  qr: string;
  /** Kunci penyiapan untuk dimasukkan manual. */
  rahasia: string;
}

function pesanError(err: { message?: string; code?: string } | null): string {
  const m = err?.message ?? '';
  if (/invalid.*code|invalid totp|mfa_verification_failed/i.test(`${m} ${err?.code ?? ''}`)) {
    return 'Kode salah atau sudah kedaluwarsa. Masukkan kode terbaru dari aplikasi authenticator.';
  }
  if (/rate|too many/i.test(m)) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  return 'Verifikasi gagal. Coba lagi.';
}

/** Mulai pendaftaran TOTP baru (sisa pendaftaran yang belum selesai dihapus dulu). */
export async function mulaiDaftarTotp(): Promise<PendaftaranTotp> {
  const supabase = getSupabaseBrowserClient();
  const { data: daftar } = await supabase.auth.mfa.listFactors();
  for (const f of daftar?.all ?? []) {
    if (f.factor_type === 'totp' && f.status !== 'verified') {
      await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `LP Tennis ${new Date().toISOString().slice(0, 16)}`,
  });
  if (error || !data) throw new Error('Pendaftaran verifikasi dua langkah gagal. Coba lagi.');
  return { factorId: data.id, qr: data.totp.qr_code, rahasia: data.totp.secret };
}

/** Verifikasi kode 6 digit. Tanpa `factorId`, pakai faktor TOTP terverifikasi milik akun. */
export async function verifikasiKode(kode: string, factorId?: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  let id = factorId;
  if (!id) {
    const { data } = await supabase.auth.mfa.listFactors();
    id = data?.totp.find((f) => f.status === 'verified')?.id;
    if (!id) throw new Error('Akun ini belum punya verifikasi dua langkah.');
  }
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: id, code: kode.trim() });
  if (error) throw new Error(pesanError(error));
}
