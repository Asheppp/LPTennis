/**
 * Variabel lingkungan Supabase yang boleh sampai ke browser (URL proyek dan publishable key).
 * Kunci rahasia (`SUPABASE_SECRET_KEY`) sengaja tidak dibaca di sini: hanya `admin.ts` (server)
 * yang memakainya.
 */
export interface SupabasePublicEnv {
  url: string;
  publishableKey: string;
}

/** `null` bila `.env.local` belum diisi. */
export function getSupabasePublicEnv(): SupabasePublicEnv | null {
  // Ditulis lengkap (bukan process.env[nama]) supaya Next bisa menyisipkannya ke bundle browser.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

export function requireSupabasePublicEnv(): SupabasePublicEnv {
  const env = getSupabasePublicEnv();
  if (!env) {
    throw new Error(
      'Supabase belum dikonfigurasi: isi NEXT_PUBLIC_SUPABASE_URL dan ' +
        'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env.local (lihat .env.example).',
    );
  }
  return env;
}
