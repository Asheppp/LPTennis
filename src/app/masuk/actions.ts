'use server';

import { headers } from 'next/headers';
import { ambilProfilSesi, berandaUntukPeran } from '@/lib/auth/sesi';
import { safeCallbackPath } from '@/lib/store/auth';
import { cekBatasPermintaan } from '@/lib/store/booking-wa-server';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { createSupabasePublicClient } from '@/lib/supabase/publik';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export type HasilMasuk = { ok: true; peran: string } | { ok: false; pesan: string };

function pesanSupabase(message: string): string {
  const teks = message.toLowerCase();
  if (teks.includes('invalid login credentials')) return 'Email atau kata sandi tidak cocok.';
  if (teks.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Hubungi admin LP Tennis untuk mengaktifkan akun.';
  }
  if (teks.includes('rate limit') || teks.includes('too many')) {
    return 'Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu coba lagi.';
  }
  console.error('[masuk] Supabase Auth gagal:', message);
  return 'Gagal masuk. Coba lagi sebentar lagi.';
}

const DOMAIN_USERNAME_BAWAAN = 'lptennis.test';

/** Terima email penuh atau username singkat (mis. "admin" → "admin@lptennis.test"). */
function normalkanIdentitasMasuk(input: string): string {
  const teks = input.trim().toLowerCase();
  if (!teks) return '';
  return teks.includes('@') ? teks : `${teks}@${DOMAIN_USERNAME_BAWAAN}`;
}

/** Masuk dengan email atau username dan kata sandi (Supabase Auth). Sesi disimpan di cookie oleh server. */
export async function masukAction(email: string, password: string): Promise<HasilMasuk> {
  if (!getSupabasePublicEnv()) {
    return {
      ok: false,
      pesan: 'Supabase belum dikonfigurasi. Isi .env.local lalu jalankan ulang server.',
    };
  }
  const surel = normalkanIdentitasMasuk(email);
  if (!surel || !password) {
    return { ok: false, pesan: 'Email atau username dan kata sandi wajib diisi.' };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: surel, password });
  if (error || !data.user) {
    return { ok: false, pesan: error ? pesanSupabase(error.message) : 'Gagal masuk.' };
  }

  const { data: profil } = await supabase
    .from('profiles')
    .select('peran, aktif')
    .eq('id', data.user.id)
    .maybeSingle();

  if (profil && profil.aktif === false) {
    await supabase.auth.signOut();
    return { ok: false, pesan: 'Akun ini sedang dinonaktifkan. Hubungi admin LP Tennis.' };
  }

  return { ok: true, peran: profil?.peran ?? 'pemain' };
}

/** Keluar dari sesi Supabase. */
export async function keluarAction(): Promise<void> {
  if (!getSupabasePublicEnv()) return;
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}

/** Kirim tautan atur ulang kata sandi ke email akun. Jawaban selalu sama (anti-enumerasi). */
export async function kirimAturUlangAction(email: string): Promise<{ ok: true }> {
  const surel = email.trim().toLowerCase();
  if (!surel) return { ok: true };
  if (!getSupabasePublicEnv()) return { ok: true };

  const h = await headers();
  const asal = h.get('origin') ?? `https://${h.get('host') ?? 'localhost:3000'}`;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(surel, {
    redirectTo: `${asal}/atur-sandi/`,
  });
  if (error) {
    // Tetap balas sukses supaya orang tidak bisa menebak email mana yang terdaftar.
    console.error('[masuk] kirim atur ulang gagal:', error.message);
  }
  return { ok: true };
}

/**
 * Kirim tautan masuk sekali klik (magic link) untuk akun pemain opsional (PRD F-12).
 * Jika email belum terdaftar, Supabase Auth membuat akun pemain baru otomatis.
 */
export async function kirimTautanMasukAction(
  email: string,
  nextPath?: string | null,
): Promise<{ ok: true } | { ok: false; pesan: string }> {
  if (!getSupabasePublicEnv()) {
    return {
      ok: false,
      pesan: 'Supabase belum dikonfigurasi. Isi .env.local lalu jalankan ulang server.',
    };
  }
  const surel = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(surel)) {
    return { ok: false, pesan: 'Alamat email tidak valid.' };
  }

  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'tanpa-ip';
  try {
    await cekBatasPermintaan('masukEmail', ip);
  } catch {
    return { ok: false, pesan: 'Terlalu banyak permintaan tautan masuk. Tunggu beberapa menit.' };
  }

  const asal = h.get('origin') ?? `https://${h.get('host') ?? 'localhost:3000'}`;
  const nextAman = safeCallbackPath(nextPath);
  const emailRedirectTo = `${asal}/auth/callback/${nextAman ? `?next=${encodeURIComponent(nextAman)}` : ''}`;

  // Pakai klien publik (aliran implicit, tanpa cookie PKCE) agar tautan email tetap bisa
  // dibuka dari browser, profil, atau perangkat lain tanpa error code_verifier hilang.
  const supabase = createSupabasePublicClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: surel,
    options: { emailRedirectTo, shouldCreateUser: true },
  });
  if (error) {
    const teks = error.message.toLowerCase();
    if (teks.includes('rate limit') || teks.includes('too many') || teks.includes('seconds')) {
      return {
        ok: false,
        pesan: 'Terlalu banyak permintaan tautan masuk. Tunggu sebentar lalu coba lagi.',
      };
    }
    console.error('[masuk] kirim magic link gagal:', error.message);
    return { ok: false, pesan: 'Gagal mengirim tautan masuk. Coba lagi sebentar lagi.' };
  }
  return { ok: true };
}

/**
 * Validasi sesi setelah `/auth/callback` menyimpan cookie login: pastikan akun aktif lalu
 * tentukan tujuan redirect yang aman.
 */
export async function selesaikanCallbackAction(
  nextPath?: string | null,
): Promise<{ ok: true; tujuan: string } | { ok: false; galat: 'tautan' | 'nonaktif' }> {
  if (!getSupabasePublicEnv()) return { ok: false, galat: 'tautan' };
  const profil = await ambilProfilSesi();
  if (!profil) return { ok: false, galat: 'tautan' };
  if (!profil.aktif) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    return { ok: false, galat: 'nonaktif' };
  }
  const tujuan = safeCallbackPath(nextPath) ?? berandaUntukPeran(profil.peran);
  return { ok: true, tujuan };
}
