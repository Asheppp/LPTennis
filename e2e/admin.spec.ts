import { loadEnvConfig } from '@next/env';
import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

/**
 * E2E panel admin (PROMPT-SUPABASE Tahap 6): admin melihat ringkasan, mengganti rentang,
 * mengekspor CSV, dan mitra yang membuka /admin ditolak. Butuh `.env.local` Supabase dan akun
 * seed (`npm run db:seed:akun`). Dijalankan lewat `npm run test:e2e:booking`.
 */

loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });

const env = (k: string) => process.env[k]?.trim() ?? '';
const configured = Boolean(
  env('NEXT_PUBLIC_SUPABASE_URL') &&
  env('SEED_ADMIN_EMAIL') &&
  env('SEED_ADMIN_PASSWORD') &&
  env('SEED_MITRA_ONOSANT_EMAIL') &&
  env('SEED_MITRA_ONOSANT_PASSWORD'),
);

async function masuk(page: Page, email: string, sandi: string, callback: string) {
  await page.goto(`/masuk?callbackUrl=${encodeURIComponent(callback)}`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Kata sandi').fill(sandi);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
}

test.describe('Panel admin', () => {
  test.skip(!configured, 'Butuh .env.local Supabase + akun SEED_ADMIN dan SEED_MITRA_ONOSANT.');
  test.setTimeout(120_000);

  test('admin melihat ringkasan, mengganti rentang, dan mengekspor CSV', async ({ page }) => {
    await masuk(page, env('SEED_ADMIN_EMAIL'), env('SEED_ADMIN_PASSWORD'), '/admin');
    await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin', { timeout: 60_000 });

    await expect(page.getByRole('heading', { level: 1, name: 'Ringkasan' })).toBeVisible();
    for (const id of [
      'kpi-pengunjung',
      'kpi-kunjungan',
      'kpi-lunas',
      'kpi-pendapatan',
      'kpi-konversi',
      'kpi-okupansi',
    ]) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
    await expect(page.getByText('Data gagal dimuat')).toHaveCount(0);

    // Ganti rentang ke 30 hari: tersimpan di URL dan label tombol ikut berubah.
    const tombolRentang = page.getByRole('button', { name: /–|\d{4}/ }).first();
    const labelAwal = await tombolRentang.innerText();
    await tombolRentang.click();
    await page.getByRole('button', { name: '30 hari', exact: true }).click();
    await page.getByRole('button', { name: 'Terapkan', exact: true }).click();
    await page.waitForURL(/rentang=30-hari/);
    await expect(page.getByTestId('kpi-kunjungan')).toBeVisible();
    await expect(tombolRentang).not.toHaveText(labelAwal);
    await expect(page.getByText('Data gagal dimuat')).toHaveCount(0);

    // Ekspor CSV memakai rentang yang sama.
    const ekspor = page.getByRole('link', { name: /Ekspor CSV/ });
    await expect(ekspor).toHaveAttribute('href', /jenis=ringkasan/);
    await expect(ekspor).toHaveAttribute('href', /rentang=30-hari/);
    const [unduhan] = await Promise.all([page.waitForEvent('download'), ekspor.click()]);
    expect(unduhan.suggestedFilename()).toMatch(
      /^lptennis-ringkasan-\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.csv$/,
    );
    const isi = await (await unduhan.createReadStream()).toArray();
    const teks = Buffer.concat(isi).toString('utf8');
    expect(teks).toContain('Metrik');
    expect(teks).toContain('Booking lunas (online)');

    // Ekspor tercatat di log aktivitas.
    await page.goto('/admin/log?objek=ekspor');
    await expect(
      page
        .getByRole('row')
        .filter({ hasText: 'Mengekspor Ekspor CSV' })
        .filter({ hasText: '30-hari' })
        .first(),
    ).toBeVisible();
  });

  test('mitra yang membuka /admin ditolak', async ({ page }) => {
    await masuk(
      page,
      env('SEED_MITRA_ONOSANT_EMAIL'),
      env('SEED_MITRA_ONOSANT_PASSWORD'),
      '/mitra',
    );
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'), { timeout: 60_000 });

    // Layout admin menolak peran selain admin dengan halaman penjelasan, tanpa data panel.
    await page.goto('/admin');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Halaman ini untuk admin' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { level: 1, name: 'Ringkasan' })).toHaveCount(0);
    await expect(page.getByTestId('kpi-kunjungan')).toHaveCount(0);

    const ekspor = await page.request.get('/admin/ekspor?jenis=ringkasan', { maxRedirects: 0 });
    expect([302, 303, 307, 308, 403]).toContain(ekspor.status());
  });

  test.describe('akun sementara', () => {
    test.skip(!env('SUPABASE_SECRET_KEY'), 'Butuh SUPABASE_SECRET_KEY untuk membuat akun uji.');
    const service = () =>
      createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), {
        auth: { persistSession: false, autoRefreshToken: false },
      });

    async function buatAkun(peran: 'admin' | 'pemantau') {
      const db = service();
      const email = `${peran}-e2e-${Date.now().toString(36)}@example.com`;
      const sandi = `E2e-${Date.now()}-${peran}!`;
      const { data, error } = await db.auth.admin.createUser({
        email,
        password: sandi,
        email_confirm: true,
      });
      if (error) throw error;
      await db
        .from('profiles')
        .update({ peran, nama: `Uji ${peran}` })
        .eq('id', data.user.id);
      return { id: data.user.id, email, sandi };
    }

    async function hapusAkun(id: string) {
      const db = service();
      await db.from('admin_audit_log').delete().eq('user_id', id);
      await db.auth.admin.deleteUser(id);
    }

    test('pemantau hanya melihat Ringkasan dan Rekap tanpa menu operasional', async ({ page }) => {
      const akun = await buatAkun('pemantau');
      try {
        await masuk(page, akun.email, akun.sandi, '/admin');
        await expect(page.getByTestId('kpi-kunjungan')).toBeVisible({ timeout: 60_000 });
        const menu = page.getByRole('navigation').first();
        await expect(menu.getByRole('link', { name: 'Pengunjung' })).toBeVisible();
        for (const nama of [
          'Antrian konfirmasi',
          'Booking',
          'Log aktivitas',
          'Pengaturan',
          'Akun & mitra',
        ]) {
          await expect(page.getByRole('link', { name: nama, exact: true })).toHaveCount(0);
        }
        await expect(page.getByRole('heading', { name: 'Perlu perhatian' })).toHaveCount(0);

        // Halaman operasional dan data pribadi mengarah kembali ke Ringkasan.
        await page.goto('/admin/pemesan/daftar');
        await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/admin');
        const ekspor = await page.request.get('/admin/ekspor?jenis=pemesan');
        expect(ekspor.status()).toBe(403);
        const rekap = await page.request.get('/admin/ekspor?jenis=ringkasan');
        expect(rekap.status()).toBe(200);
      } finally {
        await hapusAkun(akun.id);
      }
    });
  });
});
