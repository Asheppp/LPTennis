import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { requireSupabasePublicEnv } from './env';

/**
 * Klien Supabase tanpa sesi login (peran anon) untuk data publik: katalog venue, harga,
 * ketersediaan slot. Tidak membaca cookie, sehingga halaman yang memakainya tetap bisa dirender
 * statis dan diperbarui berkala (ISR). Aman dipakai di server maupun browser.
 */
export function createSupabasePublicClient() {
  const { url, publishableKey } = requireSupabasePublicEnv();
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** URL publik foto di bucket `venue-photos`. Path yang diawali "/" adalah file lokal lama. */
export function venuePhotoUrl(storagePath: string): string {
  if (storagePath.startsWith('/')) return storagePath;
  const { url } = requireSupabasePublicEnv();
  const path = storagePath.split('/').map(encodeURIComponent).join('/');
  return `${url}/storage/v1/object/public/venue-photos/${path}`;
}
