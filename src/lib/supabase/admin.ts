import 'server-only';
import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { requireSupabasePublicEnv } from './env';

/**
 * Klien dengan secret key: melewati RLS. Hanya untuk kode server tepercaya (route handler,
 * server action) yang sudah memeriksa hak akses sendiri. `server-only` membuat build gagal bila
 * berkas ini terimpor ke komponen browser.
 */
export function createSupabaseAdminClient() {
  const { url } = requireSupabasePublicEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error('SUPABASE_SECRET_KEY belum diisi di .env.local (lihat .env.example).');
  }
  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
