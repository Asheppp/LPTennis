import { expect, test } from '@playwright/test';

test.describe('Alur booking, konflik slot bersamaan, pembayaran, dan e-tiket', () => {
  test('dua pengguna memilih slot yang sama bersamaan: hanya satu yang lolos, dan kunci kedaluwarsa melepas slot', async ({
    browser,
  }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    try {
      await Promise.all([pageA.goto('/venue/venue-a'), pageB.goto('/venue/venue-a')]);

      // Pilih tab tanggal hari ke-6 (agar selalu punya slot kosong)
      const dateButtonsA = pageA.locator('[aria-label="Pilih tanggal"] button');
      const dateButtonsB = pageB.locator('[aria-label="Pilih tanggal"] button');
      const dayCount = await dateButtonsA.count();
      expect(dayCount).toBeGreaterThanOrEqual(6);

      await dateButtonsA.nth(dayCount - 1).click();
      await dateButtonsB.nth(dayCount - 1).click();

      // Cari jam kosong yang sama di kedua halaman
      const enabledSlotA = pageA
        .locator('button[aria-label*="Kosong"], button[aria-label*="Jam sibuk tersedia"]')
        .first();
      const targetLabel = await enabledSlotA.getAttribute('aria-label');
      expect(targetLabel).toBeTruthy();

      // Ambil label jam misal "Jam 06.00"
      const jamMatch = /Jam \d{2}\.\d{2}/.exec(targetLabel ?? '');
      expect(jamMatch).not.toBeNull();
      const jamPrefix = jamMatch![0];

      const slotOnA = pageA.locator(`button[aria-label^="${jamPrefix},"]`).first();
      const slotOnB = pageB.locator(`button[aria-label^="${jamPrefix},"]`).first();

      await slotOnA.click();
      await slotOnB.click();

      // Isi form pemesan di kedua tab
      await pageA.getByLabel('Nama lengkap').fill('Pemain Uji A');
      await pageA.getByLabel('Nomor WhatsApp').fill('081234560001');
      await pageB.getByLabel('Nama lengkap').fill('Pemain Uji B');
      await pageB.getByLabel('Nomor WhatsApp').fill('081234560002');

      // Kirim booking bersamaan
      const [resA, resB] = await Promise.all([
        Promise.all([
          pageA.waitForResponse(
            (r) => r.url().includes('/api/bookings') && r.request().method() === 'POST',
          ),
          pageA.getByRole('button', { name: 'Bayar Sekarang' }).click(),
        ]).then(([r]) => r.status()),
        Promise.all([
          pageB.waitForResponse(
            (r) => r.url().includes('/api/bookings') && r.request().method() === 'POST',
          ),
          pageB.getByRole('button', { name: 'Bayar Sekarang' }).click(),
        ]).then(([r]) => r.status()),
      ]);

      const statuses = [resA, resB].sort();
      expect(statuses).toEqual([201, 409]);

      const winnerPage = resA === 201 ? pageA : pageB;
      const loserPage = resA === 409 ? pageA : pageB;

      // Pihak yang kalah melihat pesan bentrok dan slot berubah terisi
      await expect(loserPage.locator('main [role="alert"]')).toContainText(/dipesan orang lain/i);
      await expect(loserPage.locator(`button[aria-label^="${jamPrefix},"]`).first()).toBeDisabled();

      // Pihak yang menang masuk ke halaman pembayaran, batalkan dulu untuk uji pelepasan kunci slot
      await winnerPage.waitForURL(/\/pembayaran\/LP-/);
      const cancelUrl = winnerPage.url();
      const bookingCode = cancelUrl.split('/pembayaran/')[1]!;
      expect(bookingCode).toMatch(/^LP-/);

      // Uji webhook EXPIRED melepas slot kembali
      const expireRes = await winnerPage.request.post('/api/payments/webhook', {
        data: {
          gatewayRef: `EXPIRE-TEST-${bookingCode}`,
          bookingCode,
          status: 'EXPIRED',
        },
      });
      expect(expireRes.ok()).toBe(true);

      // Muat ulang di loserPage dan cek slot kembali terbuka
      await loserPage.reload();
      await loserPage
        .locator('[aria-label="Pilih tanggal"] button')
        .nth(dayCount - 1)
        .click();
      await expect(loserPage.locator(`button[aria-label^="${jamPrefix},"]`).first()).toBeEnabled();

      // Sekarang loserPage memesan slot tersebut sampai lunas & e-tiket QR muncul
      await loserPage.locator(`button[aria-label^="${jamPrefix},"]`).first().click();
      await loserPage.getByLabel('Nama lengkap').fill('Pemain Uji Sukses');
      await loserPage.getByLabel('Nomor WhatsApp').fill('081234560009');
      await loserPage.getByRole('button', { name: 'Bayar Sekarang' }).click();

      await loserPage.waitForURL(/\/pembayaran\/LP-/);
      await loserPage.getByRole('button', { name: 'Simulasi Pembayaran Berhasil' }).click();

      await loserPage.waitForURL(/\/tiket\/LP-/);
      await expect(loserPage.getByText('Lunas · Siap Main')).toBeVisible();
      await expect(loserPage.getByAltText(/Kode QR e-tiket/i)).toBeVisible();

      const cronRes = await loserPage.request.get('/api/cron/release-locks');
      expect(cronRes.ok()).toBe(true);
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
