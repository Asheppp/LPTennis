import { loadEnvConfig } from '@next/env';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { devices, expect, test, type Browser, type BrowserContext } from '@playwright/test';

loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
const secretKey = process.env.SUPABASE_SECRET_KEY?.trim() ?? '';
const configured = Boolean(supabaseUrl && secretKey);

const PREFIX_KAMPANYE = 'uji-e2e-analitik';
const TANPA_PILIHAN = { cookies: [], origins: [] };

async function bersihkan(service: SupabaseClient) {
  await service.from('analytics_events').delete().like('utm_campaign', `${PREFIX_KAMPANYE}%`);
}

/** Pengunjung baru (tanpa pilihan banner) yang membuka beranda lalu halaman lain. */
async function kunjungi(
  browser: Browser,
  kampanye: string,
  pilihan: 'Setuju' | 'Tolak',
  userAgent: string,
): Promise<BrowserContext> {
  const konteks = await browser.newContext({ storageState: TANPA_PILIHAN, userAgent });
  const page = await konteks.newPage();
  await page.goto(`/?utm_source=uji&utm_campaign=${kampanye}`);
  const banner = page.getByRole('complementary', { name: 'Kami mencatat kunjungan secara anonim' });
  await expect(banner).toBeVisible();
  await banner.getByRole('button', { name: pilihan }).click();
  await expect(banner).toBeHidden();

  // Navigasi di dalam aplikasi (client-side) lalu buka ulang halaman: banner tidak muncul lagi.
  await page.goto('/cek-pesanan');
  await expect(banner).toBeHidden();
  await page.goto('/');
  return konteks;
}

test.describe('Pencatatan kunjungan (Supabase)', () => {
  test.skip(!configured, 'Butuh .env.local Supabase untuk tes E2E pencatatan kunjungan.');

  let service: SupabaseClient;

  test.beforeAll(async () => {
    service = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await bersihkan(service);
  });

  test.afterAll(async () => {
    if (service) await bersihkan(service);
  });

  test('dua browser yang setuju = 2 pengunjung unik; yang menolak tidak dicatat', async ({
    browser,
  }) => {
    const kampanye = `${PREFIX_KAMPANYE}-${Date.now().toString(36)}`;
    const uaDesktop = devices['Desktop Chrome'].userAgent;
    const uaHp = devices['Pixel 7'].userAgent;

    const a = await kunjungi(browser, kampanye, 'Setuju', uaDesktop);
    const b = await kunjungi(browser, kampanye, 'Setuju', uaHp);
    const c = await kunjungi(browser, kampanye, 'Tolak', uaDesktop);

    // Cookie pengunjung hanya ada setelah "Setuju".
    const cookieVisitor = async (k: BrowserContext) =>
      (await k.cookies()).find((x) => x.name === 'lp_analitik_visitor')?.value ?? null;
    expect(await cookieVisitor(a)).toMatch(/^[0-9a-f-]{36}$/);
    expect(await cookieVisitor(b)).toMatch(/^[0-9a-f-]{36}$/);
    expect(await cookieVisitor(c)).toBeNull();

    await expect(async () => {
      const { data, error } = await service
        .from('analytics_events')
        .select('visitor_id, session_id, nama_event, path, sumber, perangkat')
        .eq('utm_campaign', kampanye);
      expect(error).toBeNull();
      const pengunjung = new Set(data!.map((e) => e.visitor_id));
      expect(pengunjung.size).toBe(2);
      // Tiap pengunjung membuka /, /cek-pesanan, dan / lagi.
      expect(data!.filter((e) => e.nama_event === 'page_view')).toHaveLength(6);
      expect(new Set(data!.map((e) => e.perangkat))).toEqual(new Set(['desktop', 'hp']));
      expect(data!.every((e) => e.sumber && e.session_id)).toBe(true);
    }).toPass({ timeout: 15_000, intervals: [1000, 2000] });

    // Tidak ada event dari pengunjung yang menolak (cookie-nya kosong, jadi dicek dari jumlahnya).
    const { data: semua } = await service
      .from('analytics_events')
      .select('visitor_id')
      .eq('utm_campaign', kampanye);
    expect(new Set(semua!.map((e) => e.visitor_id)).size).toBe(2);

    await Promise.all([a.close(), b.close(), c.close()]);
  });
});
