import { expect, test } from '@playwright/test';

test.describe('Alur demo tanpa backend', () => {
  test('pemain: pilih jadwal → kunci 15 menit → bayar simulasi → e-tiket → Booking Saya', async ({
    page,
  }) => {
    await page.goto('/masuk');
    await page.getByRole('button', { name: /Masuk sebagai Pemain/ }).click();
    await page.waitForURL((u) => u.pathname === '/');

    await page.goto('/venue/onosant-tennis-court');
    const slot = page
      .locator('#pilih-jadwal button[aria-label^="Jam "][aria-pressed="false"]')
      .first();
    await slot.click();
    await expect(page.locator('input[name="pemesanNama"]')).toHaveValue('Raka Pratama');
    await page.getByRole('button', { name: 'Bayar Sekarang' }).click();

    await page.waitForURL(/\/pembayaran\/?\?kode=LPT-/);
    await expect(page.getByText('Mode demo: tidak ada uang yang ditagih')).toBeVisible();
    await expect(page.getByText(/^1[45]:\d\d$/)).toBeVisible();
    await page.getByRole('button', { name: 'Saya sudah bayar (simulasi)' }).click();

    await page.waitForURL(/\/tiket\/?\?kode=LPT-/);
    await expect(page.getByAltText(/Kode QR e-tiket/)).toBeVisible();
    await expect(page.getByText('E-tiket dikirim ke WhatsApp (simulasi)')).toBeVisible();
    const kode = new URL(page.url()).searchParams.get('kode')!;

    await page.goto('/akun/booking');
    await expect(page.getByText(kode)).toBeVisible();
  });

  test('mitra: walk-in di papan jadwal langsung terisi di halaman pemain', async ({ page }) => {
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await page.getByRole('button', { name: /Masuk sebagai Mitra/ }).click();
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

  test('reset data demo menghapus perubahan di browser', async ({ page }) => {
    await page.goto('/masuk');
    await page.getByRole('button', { name: /Masuk sebagai Pemain/ }).click();
    await page.waitForURL((u) => u.pathname === '/');
    expect(await page.evaluate(() => localStorage.getItem('lptennis:session'))).not.toBeNull();

    const reset = page.locator('footer').getByRole('button', { name: 'Reset data demo' });
    await reset.click();
    await page
      .locator('footer')
      .getByRole('button', { name: /Klik lagi untuk reset/ })
      .click();
    await page.waitForLoadState('load');
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('lptennis:session')))
      .toBeNull();
  });
});
