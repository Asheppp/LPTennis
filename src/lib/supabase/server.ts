import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from './database.types';
import { requireSupabasePublicEnv } from './env';

/**
 * Klien Supabase untuk Server Component, route handler, dan server action. Memakai sesi login
 * dari cookie, jadi tunduk pada RLS sesuai pengguna yang masuk. Buat baru untuk tiap request.
 */
export async function createSupabaseServerClient() {
  const { url, publishableKey } = requireSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Dipanggil dari Server Component (cookie tidak bisa ditulis). Aman diabaikan karena
          // proxy (`src/proxy.ts`) sudah menyegarkan sesi di setiap request.
        }
      },
    },
  });
}
