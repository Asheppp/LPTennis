import { expect, test, type Page } from '@playwright/test';

/** Revisi uji HP: filter ringkas, kembali dari halaman venue, dan bar bawah booking. */

async function scrollToDirectory(page: Page) {
  await page.locator('#daftar-venue').waitFor();
  await page.evaluate(() => {
    const el = document.querySelector('#daftar-venue')!;
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 80);
  });
}

/** Pilih tanggal besok supaya selalu ada jam kosong, berapa pun jam tes dijalankan. */
async function pickTomorrow(page: Page) {
  await page.getByRole('group', { name: 'Pilih tanggal' }).getByRole('button').nth(1).click();
}

/** Bar benar-benar menempel di bawah layar (bukan ikut leluhur yang punya transform). */
async function expectBarAtViewportBottom(page: Page) {
  const box = await page.getByTestId('mobile-booking-bar').boundingBox();
  const viewport = page.viewportSize()!;
  expect(box).not.toBeNull();
  expect(Math.abs(box!.y + box!.height - viewport.height)).toBeLessThanOrEqual(1);
}

const freeSlots = (page: Page) =>
  page.locator('#pilih-jadwal button[aria-label^="Jam "][aria-pressed="false"]');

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

  test('bar bawah: total sama dengan ringkasan, validasi nama, lalu ke pembayaran', async ({
    page,
  }) => {
    // Dev server mengompilasi /pembayaran saat pertama dibuka.
    test.setTimeout(90_000);
    await page.goto('/venue/onosant-tennis-court/');
    await pickTomorrow(page);
    await freeSlots(page).first().click();
    await freeSlots(page).first().click();
    await page
      .getByRole('button', { name: /^Tambah / })
      .first()
      .click();

    // Tombol atas sudah lewat dan tombol bayar belum terlihat → bar muncul
    await page.getByRole('heading', { name: '3. Pilih jam main' }).scrollIntoViewIfNeeded();
    const bar = page.getByTestId('mobile-booking-bar');
    await expect(bar).toHaveAttribute('aria-hidden', 'false');
    await expect(bar).toHaveAttribute('data-state', 'dipilih');
    await expectBarAtViewportBottom(page);
    await expect(bar).toContainText(/^2 jam · Lapangan/);
    const summary = (await page.getByTestId('summary-total').textContent())!;
    await expect(page.getByTestId('mobile-bar-total')).toHaveText(`Total ${summary}`);

    // Nama kosong → fokus ke field nama dengan pesan error
    await bar.getByRole('button', { name: 'Lanjut bayar' }).click();
    const nama = page.getByLabel('Nama lengkap');
    await expect(nama).toBeFocused();
    await expect(page.getByText('Isi nama lengkap pemesan.')).toBeVisible();
    await expect(page).toHaveURL(/\/venue\//);

    await nama.fill('Raka Pratama');
    await page.getByLabel('Nomor WhatsApp').fill('081234567890');
    await page.getByRole('heading', { name: '3. Pilih jam main' }).scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute('aria-hidden', 'false');
    await bar.getByRole('button', { name: 'Lanjut bayar' }).click();
    await page.waitForURL(/\/pembayaran\/?\?kode=LPT-/);

    // Kembali ke venue: slot masih dikunci → hitung mundur + lanjut ke pembayaran
    await page.goBack();
    await page.getByRole('heading', { name: '3. Pilih jam main' }).scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute('data-state', 'dikunci');
    await expect(bar).toContainText(/Slot dikunci\s*(selama\s*)?1[45]:\d\d/);
    await expectBarAtViewportBottom(page);
    await expect(bar.getByRole('link', { name: 'Lanjut ke pembayaran' })).toBeVisible();
  });

  test('bar tersembunyi saat tombol "Bayar Sekarang" terlihat', async ({ page }) => {
    await page.goto('/venue/onosant-tennis-court/');
    await pickTomorrow(page);
    await freeSlots(page).first().click();
    const bar = page.getByTestId('mobile-booking-bar');

    await page.getByRole('heading', { name: '3. Pilih jam main' }).scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute('aria-hidden', 'false');
    await expectBarAtViewportBottom(page);
    // Bar tidak menutupi isi terakhir halaman (padding bawah footer)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const footerText = page.getByText(/Prototipe tugas tanpa server/);
    const textBox = await footerText.boundingBox();
    const barBox = await bar.boundingBox();
    if (textBox && barBox && (await bar.getAttribute('aria-hidden')) === 'false') {
      expect(textBox.y + textBox.height).toBeLessThanOrEqual(barBox.y);
    }

    await page.getByRole('button', { name: 'Bayar Sekarang' }).scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute('aria-hidden', 'true');

    await page.getByRole('heading', { name: '3. Pilih jam main' }).scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute('aria-hidden', 'false');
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
