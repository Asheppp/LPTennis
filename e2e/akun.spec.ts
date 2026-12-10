import { expect, test } from '@playwright/test';
import { loginAs, logout } from './helpers';

test.describe('Akun dan penjagaan halaman', () => {
  test('mitra masuk lalu membuka Dashboard Mitra', async ({ page }) => {
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));

    await expect(page.getByRole('heading', { level: 1 })).toContainText('OnoSant');

    await page
      .getByRole('navigation', { name: 'Menu dashboard mitra' })
      .getByRole('link', { name: 'Antrian konfirmasi' })
      .click();
    await page.waitForURL((u) => u.searchParams.get('tab') === 'antrian');
    await expect(page.getByRole('heading', { name: 'Antrian konfirmasi' })).toBeVisible();
  });

  test('akun mitra tidak bisa membuka dashboard admin', async ({ page }) => {
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));

    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Halaman ini untuk admin' })).toBeVisible();
  });

  test('semua tab dashboard mitra termuat dari Supabase', async ({ page }) => {
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));

    const nav = page.getByRole('navigation', { name: 'Menu dashboard mitra' });
    for (const [tautan, judul] of [
      ['Semua booking', 'Semua booking'],
      ['Pembayaran', 'Riwayat pembayaran'],
      ['Lapangan & harga', 'Lapangan & harga'],
      ['Profil venue & foto', 'Profil venue'],
      ['Jadwal & check-in', 'Papan jadwal'],
    ] as const) {
      await nav.getByRole('link', { name: tautan, exact: true }).click();
      await expect(page.getByRole('heading', { name: judul })).toBeVisible();
      await expect(page.getByText('Gagal memuat data.')).toHaveCount(0);
    }
  });

  test('keluar mengakhiri sesi dan header kembali menampilkan Masuk', async ({ page }) => {
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));

    await logout(page);
    await expect(page.getByRole('link', { name: 'Masuk', exact: true }).first()).toBeVisible();

    // Halaman mitra kembali dijaga: diarahkan ke halaman masuk.
    await page.goto('/mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/masuk'));
  });
});
