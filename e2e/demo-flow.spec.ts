import { expect, test } from '@playwright/test';
import { loginAs } from './helpers';

test.describe('Alur demo tanpa backend', () => {
  test('mitra: walk-in di papan jadwal langsung terisi di halaman pemain', async ({ page }) => {
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));

    await page
      .getByRole('group', { name: 'Tanggal jadwal (WIB)' })
      .getByRole('button')
      .nth(1)
      .click();
    await page.locator('button[aria-label*="Tambah walk-in"]').first().click();
    await page.getByLabel('Nama pemesan').fill('Budi Walkin');
    await page.getByRole('button', { name: 'Simpan walk-in' }).click();
    await expect(page.locator('[aria-label*="Budi Walkin"]').first()).toBeVisible();
  });

  test('reset data demo di Dashboard Admin menghapus perubahan di browser', async ({ page }) => {
    await page.goto('/masuk');
    await loginAs(page, 'admin');
    await page.waitForURL((u) => u.pathname.startsWith('/admin'));
    expect(await page.evaluate(() => localStorage.getItem('lptennis:session'))).not.toBeNull();

    // Footer tidak lagi memuat tombol reset; tombolnya ada di Dashboard Admin.
    await expect(
      page.locator('footer').getByRole('button', { name: 'Reset data demo' }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Reset data demo' }).first().click();
    await page
      .getByRole('button', { name: /Klik lagi untuk reset/ })
      .first()
      .click();
    await page.waitForLoadState('load');
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('lptennis:session')))
      .toBeNull();
  });
});
