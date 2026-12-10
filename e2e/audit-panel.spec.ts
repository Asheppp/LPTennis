import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { harusLolosAxe } from './axe';
import { loginAs } from './helpers';

/**
 * Audit aksesibilitas (axe) seluruh halaman panel: admin, Dashboard Mitra (semua tab), dan
 * halaman akun pemain. Halaman publik diaudit di `audit.spec.ts`.
 */

const env = (k: string) => process.env[k]?.trim() ?? '';

const HALAMAN_ADMIN = [
  '/admin',
  '/admin/pengunjung',
  '/admin/pemesan',
  '/admin/pemesan/daftar',
  '/admin/laporan',
  '/admin/antrian',
  '/admin/venue',
  '/admin/pengajuan',
  '/admin/booking',
  '/admin/pembayaran',
  '/admin/pembayaran/pencairan',
  '/admin/akun',
  '/admin/log',
  '/admin/pengaturan',
];

const TAB_MITRA = ['jadwal', 'antrian', 'booking', 'lapangan', 'pembayaran', 'profil'];

async function tungguSiap(page: import('@playwright/test').Page) {
  await page.waitForLoadState('load');
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 30_000 });
  // Grafik dan animasi masuk butuh sesaat setelah render.
  await page.waitForTimeout(400);
}

test.describe('Audit axe panel', () => {
  test('semua halaman admin', async ({ page }) => {
    test.slow();
    await page.goto('/masuk?callbackUrl=%2Fadmin');
    await loginAs(page, 'admin');
    await page.waitForURL((u) => u.pathname.startsWith('/admin'));
    for (const url of HALAMAN_ADMIN) {
      await page.goto(url);
      await tungguSiap(page);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await harusLolosAxe(page, url);
    }
  });

  test('semua tab Dashboard Mitra', async ({ page }) => {
    test.slow();
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));
    for (const tab of TAB_MITRA) {
      await page.goto(`/mitra?tab=${tab}`);
      await tungguSiap(page);
      await harusLolosAxe(page, `/mitra?tab=${tab}`);
    }
  });

  test('halaman akun pemain', async ({ page }) => {
    test.skip(!env('SUPABASE_SECRET_KEY'), 'Butuh SUPABASE_SECRET_KEY untuk membuat akun uji.');
    const service = createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await service.auth.admin.generateLink({
      type: 'magiclink',
      email: `pemain-axe-${Date.now().toString(36)}@example.com`,
    });
    expect(error).toBeNull();
    const userId = data.user?.id;
    try {
      const token = data.properties?.hashed_token ?? '';
      const tipe = data.properties?.verification_type ?? 'magiclink';
      await page.goto(
        `/auth/callback/?token_hash=${encodeURIComponent(token)}&type=${encodeURIComponent(tipe)}`,
      );
      await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/akun', { timeout: 60_000 });
      await tungguSiap(page);
      await harusLolosAxe(page, '/akun');
    } finally {
      if (userId) await service.auth.admin.deleteUser(userId);
    }
  });
});
