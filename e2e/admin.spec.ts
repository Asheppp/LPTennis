import { expect, test } from '@playwright/test';

test.describe('Dashboard Admin (A-01 s/d A-05)', () => {
  test('admin dapat mengelola venue unggulan hero dan langsung mengubah beranda', async ({
    page,
  }) => {
    await page.goto('/admin');
    await page.waitForURL(/\/masuk/);

    await page.getByRole('button', { name: 'Admin', exact: true }).click();
    await page.getByRole('button', { name: 'Masuk' }).click();
    await page.waitForURL((url) => url.pathname === '/admin');
    await expect(page.getByRole('heading', { name: 'Dashboard Admin LP Tennis' })).toBeVisible();

    // Cek tab Venue Info Saja
    await page.getByRole('button', { name: 'Venue Info Saja' }).click();
    await expect(page.getByText(/Lapangan Tenis Gajahmungkur/i)).toBeVisible();

    // Pindah ke tab Venue Unggulan Hero, tukar slide 1 & 2 ([Venue A] <-> [Venue B])
    await page.getByRole('button', { name: 'Venue Unggulan Hero' }).click();
    const turunButtons = page.getByRole('button', { name: 'Turun' });
    await turunButtons.first().click();
    await page.getByRole('button', { name: /Simpan Urutan Hero/i }).click();
    await expect(
      page.getByText(/Urutan venue unggulan hero beranda berhasil diperbarui/i),
    ).toBeVisible();

    // Cek beranda langsung menampilkan [Venue B]
    await page.goto('/');
    await expect(page.locator('h1:visible')).toContainText('[Venue B]');

    // Kembalikan urutan semula agar data seed tetap konsisten
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Venue Unggulan Hero' }).click();
    await page.getByRole('button', { name: 'Turun' }).first().click();
    await page.getByRole('button', { name: /Simpan Urutan Hero/i }).click();
    await expect(
      page.getByText(/Urutan venue unggulan hero beranda berhasil diperbarui/i),
    ).toBeVisible();

    await page.goto('/');
    await expect(page.locator('h1:visible')).toContainText('[Venue A]');
  });
});
