import { expect, test, type Page } from '@playwright/test';

/** Revisi uji HP: filter ringkas dan kembali dari halaman venue. Bar booking: booking-wa.spec.ts. */

async function scrollToDirectory(page: Page) {
  await page.locator('#daftar-venue').waitFor();
  await page.evaluate(() => {
    const el = document.querySelector('#daftar-venue')!;
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80);
  });
}

test.describe('HP 390 × 844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('bottom sheet filter: kecamatan + fasilitas, jumlah hasil, chip aktif, reset', async ({
    page,
  }) => {
    await page.goto('/');
    await scrollToDirectory(page);

    // Tidak ada lagi deretan chip kecamatan; baris filter aktif tersembunyi.
    await expect(page.getByRole('group', { name: 'Filter aktif' })).toHaveCount(0);
    await page.getByRole('button', { name: /^Filter/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Filter venue' });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Tutup filter venue' })).toBeFocused();

    await sheet.getByLabel('Banyumanik').check();
    await sheet.getByLabel('Lampu Malam').check();
    const showButton = sheet.getByRole('button', { name: /^Tampilkan \d+ venue$/ });
    const count = Number((await showButton.textContent())!.match(/\d+/)![0]);
    await showButton.click();
    await expect(sheet).toBeHidden();

    await expect(page).toHaveURL(/area=Banyumanik/);
    await expect(page).toHaveURL(/fasilitas=lampu-malam/);
    await expect(page.getByTestId('venue-card')).toHaveCount(count);
    const active = page.getByRole('group', { name: 'Filter aktif' });
    await expect(active.getByRole('button', { name: 'Hapus filter Banyumanik' })).toBeVisible();
    await expect(active.getByRole('button', { name: 'Hapus filter Lampu Malam' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Filter, 2 aktif' })).toBeVisible();

    // Hapus satu chip
    await active.getByRole('button', { name: 'Hapus filter Lampu Malam' }).click();
    await expect(page).not.toHaveURL(/fasilitas=/);
    await expect(page.getByRole('button', { name: 'Filter, 1 aktif' })).toBeVisible();

    // Reset di dalam sheet mengembalikan jumlah bawaan
    await page.getByRole('button', { name: /^Filter/ }).click();
    await sheet.getByRole('button', { name: 'Reset' }).click();
    await expect(sheet.getByLabel('Semua area')).toBeChecked();
    await sheet.getByRole('button', { name: /^Tampilkan \d+ venue$/ }).click();
    await expect(page.getByRole('group', { name: 'Filter aktif' })).toHaveCount(0);
    await expect(page).not.toHaveURL(/area=/);

    // Escape menutup sheet tanpa menerapkan perubahan
    await page.getByRole('button', { name: /^Filter/ }).click();
    await sheet.getByLabel('Candisari').check();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(page).not.toHaveURL(/area=/);
  });

  test('beranda → venue → kembali: filter dan posisi scroll dipulihkan', async ({ page }) => {
    await page.goto('/?area=Banyumanik');
    const cards = page.getByTestId('venue-card');
    await expect(cards.first()).toBeVisible();
    await cards.nth(1).scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 120));
    const savedY = await page.evaluate(() => window.scrollY);
    const name = (await cards.nth(1).locator('h3').textContent())!.trim();

    await cards.nth(1).getByRole('link', { name: 'Lihat jadwal' }).click();
    await page.waitForURL(/\/venue\//);
    const venueUrl = page.url();
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(50);

    // Tombol back browser. Toleransi 100 px: di dev server tinggi konten kadang bergeser sedikit
    // setelah dipulihkan; tanpa pemulihan selisihnya ribuan piksel (halaman mulai dari atas).
    await page.goBack();
    await expect(page).toHaveURL(/area=Banyumanik/);
    await expect(
      page.getByRole('group', { name: 'Filter aktif' }).getByText('Banyumanik'),
    ).toBeVisible();
    await expect
      .poll(() => page.evaluate((y) => Math.abs(window.scrollY - y), savedY))
      .toBeLessThan(100);

    // Tautan "Kembali ke daftar venue". Muat ulang dulu: di dev server (bukan build produksi)
    // navigasi pertama setelah back browser kadang tidak di-commit router Next.
    // Karena itu halaman venue dibuka langsung; posisi beranda dari klik kartu tadi masih ada
    // di sessionStorage.
    await page.goto(venueUrl);
    await page.getByRole('link', { name: 'Kembali ke daftar venue' }).click();
    await page.waitForURL(/area=Banyumanik/);
    await expect(cards.nth(1)).toBeVisible();
    await expect
      .poll(() => page.evaluate((y) => Math.abs(window.scrollY - y), savedY))
      .toBeLessThan(100);
  });
});

for (const width of [768, 1440]) {
  test(`filter ringkas dan halaman venue rapi di ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await scrollToDirectory(page);

    // Desktop/tablet: dropdown kecamatan & permukaan + popover "Filter lainnya"
    await page.getByRole('combobox', { name: 'Kecamatan', exact: true }).selectOption('Banyumanik');
    await expect(page).toHaveURL(/area=Banyumanik/);
    await page.getByRole('button', { name: /Filter lainnya/ }).click();
    const popover = page.getByRole('dialog', { name: 'Filter lainnya' });
    await expect(popover).toBeVisible();
    await popover.getByLabel('Indoor', { exact: true }).click();
    await expect(page).toHaveURL(/tipe=indoor/);
    await expect(popover.getByLabel('Indoor', { exact: true })).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await page.getByRole('button', { name: 'Reset semua' }).click();
    await expect(page.getByRole('group', { name: 'Filter aktif' })).toHaveCount(0);

    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(homeOverflow).toBeLessThanOrEqual(0);

    await page.goto('/venue/onosant-tennis-court/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const venueOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(venueOverflow).toBeLessThanOrEqual(0);
    // Bar bawah hanya untuk HP
    await expect(page.getByTestId('mobile-booking-bar')).toBeHidden();
  });
}
