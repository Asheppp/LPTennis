import { expect, test } from '@playwright/test';

test.describe('Dashboard Mitra & sinkronisasi walk-in', () => {
  test('akses /mitra dibatasi peran mitra dan walk-in membuat slot langsung terisi di halaman pemain', async ({
    browser,
  }) => {
    const mitraContext = await browser.newContext();
    const playerContext = await browser.newContext();
    const mitraPage = await mitraContext.newPage();
    const playerPage = await playerContext.newPage();

    try {
      // 1. Belum login -> diarahkan ke /masuk
      await mitraPage.goto('/mitra');
      await mitraPage.waitForURL(/\/masuk/);

      // 2. Masuk sebagai mitra@lptennis.id
      await mitraPage.getByRole('button', { name: 'Mitra (Venue A–C)' }).click();
      await mitraPage.getByRole('button', { name: 'Masuk' }).click();
      await mitraPage.waitForURL(/\/mitra/);
      await expect(mitraPage.getByRole('heading', { name: '[Venue A]' })).toBeVisible();

      // 3. Pindah ke tanggal +4 hari ke depan agar bersih
      const todayInput = await mitraPage.locator('input[name="mitra-date"]').inputValue();
      const baseDate = new Date(`${todayInput}T00:00:00.000Z`);
      baseDate.setUTCDate(baseDate.getUTCDate() + 4);
      const targetDateStr = baseDate.toISOString().slice(0, 10);

      await mitraPage.goto(`/mitra?tanggal=${targetDateStr}`);
      await expect(
        mitraPage
          .getByRole('heading', { name: `Papan Jadwal (${targetDateStr})` })
          .locator('visible=true'),
      ).toBeVisible();

      // 4. Klik sel kosong pertama (mis. jam 06.00 / atau tombol walk-in pertama) di papan jadwal
      const firstEmptyCell = mitraPage.locator('button[title^="Walk-in "]').first();
      const cellTitle = await firstEmptyCell.getAttribute('title');
      expect(cellTitle).toBeTruthy();
      const jamMatch = /jam (\d{2}\.\d{2})/.exec(cellTitle ?? '');
      expect(jamMatch).not.toBeNull();
      const targetJamLabel = jamMatch![1];

      await firstEmptyCell.click();
      await mitraPage.getByLabel('Nama pemesan').fill('Walk-in E2E');
      await mitraPage.getByLabel('Nomor WhatsApp / Telepon').fill('081234569999');
      await Promise.all([
        mitraPage.waitForResponse(
          (r) => r.url().includes('/api/mitra/walk-in') && r.request().method() === 'POST',
        ),
        mitraPage.getByRole('button', { name: 'Simpan Booking Walk-in' }).click(),
      ]);

      // 5. Tunggu modal tertutup & pastikan muncul di tabel check-in berikutnya di Dashboard Mitra
      await expect(mitraPage.getByRole('dialog')).toHaveCount(0);
      await expect(mitraPage.getByText('Walk-in E2E').first()).toBeVisible();

      // 6. Cek di halaman pemain (/venue/venue-a) bahwa jam tersebut sekarang TERISI (disabled)
      await playerPage.goto(`/venue/venue-a?tanggal=${targetDateStr}`);
      const playerSlot = playerPage.locator(`button[aria-label^="Jam ${targetJamLabel},"]`).first();
      await expect(playerSlot).toBeDisabled();
    } finally {
      await mitraContext.close();
      await playerContext.close();
    }
  });
});
