'use client';

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { getSupabasePublicEnv } from '@/lib/supabase/env';

const TIPE_OTP = new Set(['magiclink', 'email', 'signup', 'invite']);

/**
 * Login OAuth Google di browser untuk akun pemain opsional (PRD F-12).
 * Lapisan tipis di atas `supabase.auth.signInWithOAuth` supaya komponen tidak mengimpor klien
 * Supabase langsung.
 */
export async function mulaiMasukGoogle(callbackUrl: string | null): Promise<string | null> {
  if (!getSupabasePublicEnv()) {
    return 'Supabase belum dikonfigurasi. Isi .env.local lalu jalankan ulang server.';
  }
  const supabase = getSupabaseBrowserClient();
  const tujuan = `${window.location.origin}/auth/callback/${callbackUrl ? `?next=${encodeURIComponent(callbackUrl)}` : ''}`;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: tujuan },
  });
  if (!error) return null;
  const msg = error.message.toLowerCase();
  return msg.includes('provider') || msg.includes('enabled')
    ? 'Masuk dengan Google belum diaktifkan di server ini. Gunakan tautan masuk lewat email.'
    : 'Gagal memulai login Google. Coba lagi sebentar lagi.';
}

let prosesCallback: Promise<{ ok: boolean; next: string | null }> | null = null;

async function jalankanAuthBrowser(): Promise<{ ok: boolean; next: string | null }> {
  if (!getSupabasePublicEnv()) return { ok: false, next: null };

  // Baca parameter sebelum klien Supabase sempat memodifikasi URL.
  const search = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const next = search.get('next');
  const errorParam = search.get('error') || hash.get('error');
  const code = search.get('code');
  const tokenHash = search.get('token_hash');
  const type = search.get('type');
  const accessToken = hash.get('access_token');
  const refreshToken = hash.get('refresh_token');

  if (errorParam) {
    return { ok: false, next };
  }

  const supabase = getSupabaseBrowserClient();

  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    return { ok: !error, next };
  }

  if (tokenHash && type && TIPE_OTP.has(type)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as 'magiclink' | 'email' | 'signup' | 'invite',
    });
    return { ok: !error, next };
  }

  // `getSession()` menunggu inisialisasi `detectSessionInUrl` selesai dulu supaya tidak menukar
  // `code` PKCE dua kali.
  const awal = await supabase.auth.getSession();
  if (awal.data.session) {
    return { ok: true, next };
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    return { ok: !error, next };
  }

  return { ok: false, next };
}

/**
 * Selesaikan callback Supabase Auth di browser untuk tiga format sekaligus:
 * 1. `#access_token=...&refresh_token=...` (tautan magic link lintas browser/perangkat)
 * 2. `?token_hash=...&type=...` (template email kustom / OTP hash)
 * 3. `?code=...` (PKCE, dipakai OAuth Google)
 *
 * Dideduplikasi per halaman agar React Strict Mode di dev tidak menukar token dua kali.
 */
export function selesaikanAuthBrowser(): Promise<{ ok: boolean; next: string | null }> {
  if (!prosesCallback) {
    prosesCallback = jalankanAuthBrowser().finally(() => {
      // Biarkan hasil dipakai selama komponen ini terpasang; reset setelah tick berikutnya.
      setTimeout(() => {
        prosesCallback = null;
      }, 2000);
    });
  }
  return prosesCallback;
}
