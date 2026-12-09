'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './database.types';
import { requireSupabasePublicEnv } from './env';

let browserClient: ReturnType<typeof createBrowserClient<Database>> | null = null;

/**
 * Klien Supabase untuk komponen di browser (mis. Realtime). Hanya memakai publishable key,
 * jadi semua akses tetap dibatasi RLS. Satu instance dipakai bersama di seluruh tab.
 */
export function getSupabaseBrowserClient() {
  if (!browserClient) {
    const { url, publishableKey } = requireSupabasePublicEnv();
    browserClient = createBrowserClient<Database>(url, publishableKey);
  }
  return browserClient;
}
