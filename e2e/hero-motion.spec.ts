import { expect, test } from '@playwright/test';

test.describe('Hero Timed Cards Opening, interaksi, reduced motion, dan responsif', () => {
  test('sinkronisasi slide, klik kartu, panah membungkus, keyboard, dan jeda saat hover/fokus/tombol', async ({
    page,
  }) => {
    await page.goto('/');

    const hero = page.locator('section[aria-roledescription="carousel"]');
    const counter = page.getByTestId('hero-slide-counter');
    const title = hero.locator('h1');

    // Slide awal adalah 01 / 05 (venue unggulan urutan pertama dari data demo)
    await expect(counter).toContainText('01');
    await expect(counter).toContainText('/ 05');
    await expect(title).toContainText('OnoSant Tennis Court');

    // Klik kartu venue berikutnya (Unity Sports Center) -> langsung melompat ke slide 03
    await hero.getByRole('button', { name: /Pilih slide Unity Sports Center/i }).click();
    await expect(counter).toContainText('03');
    await expect(title).toContainText('Unity Sports Center');
    const progressAfterManual = Number(
      await page.getByTestId('hero-progress-bar').getAttribute('data-progress'),
    );
    expect(progressAfterManual).toBeLessThan(0.15);

    // Panah membungkus: ke slide 01 lalu tekan Slide sebelumnya -> 05
    await hero.getByRole('button', { name: /Pilih slide OnoSant Tennis Court/i }).click();
    await expect(counter).toContainText('01');
    await hero.getByRole('button', { name: 'Slide sebelumnya' }).click();
    await expect(counter).toContainText('05');
    await expect(title).toContainText('GOR Indoor Pamularsih');

    // Panah keyboard kanan membungkus kembali ke 01
    await hero.getByRole('button', { name: 'Slide berikutnya' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(counter).toContainText('01');
    await expect(title).toContainText('OnoSant Tennis Court');

    // Verifikasi 3 putaran penuh (15 langkah) tetap sinkron antara nomor slide dan judul venue
    const expectedNames = [
      'OnoSant Tennis Court',
      'JJTC Bukitsari Tennis Park',
      'Unity Sports Center',
      'Cross Court Tennis & Pickleball',
      'GOR Indoor Pamularsih',
    ];
    for (let step = 1; step <= 15; step++) {
      await hero.getByRole('button', { name: 'Slide berikutnya' }).click();
      const idx = step % 5;
      await expect(counter).toContainText(String(idx + 1).padStart(2, '0'));
      await expect(title).toContainText(expectedNames[idx]!);
    }

    // Tombol jeda menjeda auto-advance
    const pauseBtn = hero.getByRole('button', { name: 'Jeda putar otomatis' });
    await pauseBtn.click();
    await expect(hero).toHaveAttribute('data-paused', 'true');
    await expect(hero.getByRole('button', { name: 'Putar slide otomatis' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Putar kembali lalu uji auto-advance jeda saat fokus di form cari
    await hero.getByRole('button', { name: 'Putar slide otomatis' }).click();
    await hero.getByLabel('Area / Kecamatan').focus();
    await expect(hero).toHaveAttribute('data-paused', 'true');

    // Keluar fokus dan pastikan mouse jauh dari hero -> auto-advance berjalan hingga slide 02
    await page.mouse.move(0, 900);
    await page.locator('#malam-ini').click();
    await expect(counter).toContainText('02', { timeout: 9000 });
    await expect(title).toContainText('JJTC Bukitsari Tennis Park');
  });

  test('mematikan gerak otomatis saat prefers-reduced-motion: reduce', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    const hero = page.locator('section[aria-roledescription="carousel"]');
    await expect(hero).toHaveAttribute('data-paused', 'true');
    await expect(hero.getByRole('button', { name: 'Putar slide otomatis' })).toBeVisible();

    // Slide tetap bisa diganti secara manual
    await hero.getByRole('button', { name: 'Slide berikutnya' }).click();
    await expect(page.getByTestId('hero-slide-counter')).toContainText('02');
  });

  test('tata letak bersih tanpa scroll menyamping pada lebar 360, 768, dan 1440 px', async ({
    page,
  }) => {
    for (const viewport of [
      { width: 360, height: 740 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/');

      const hero = page.locator('section[aria-roledescription="carousel"]:visible').first();
      await expect(hero.locator('h1:visible')).toBeVisible();
      await expect(hero.getByRole('button', { name: 'Cari Lapangan' })).toBeVisible();

      // Pastikan tidak ada scroll menyamping di halaman
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth);

      // Pastikan judul hero tidak bertumpuk dengan tombol kartu pertama
      const titleBox = await hero.locator('h1').boundingBox();
      const firstCardBox = await hero
        .locator('button[aria-label^="Pilih slide "]')
        .first()
        .boundingBox();
      expect(titleBox).not.toBeNull();
      expect(firstCardBox).not.toBeNull();
      if (titleBox && firstCardBox) {
        const overlapsVertically =
          titleBox.y < firstCardBox.y + firstCardBox.height &&
          titleBox.y + titleBox.height > firstCardBox.y;
        const overlapsHorizontally =
          titleBox.x < firstCardBox.x + firstCardBox.width &&
          titleBox.x + titleBox.width > firstCardBox.x;
        expect(overlapsVertically && overlapsHorizontally).toBe(false);
      }
    }

    // Uji bar bawah HP muncul saat scroll melewati tombol atas di /venue/onosant-tennis-court
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/venue/onosant-tennis-court');
    await page.evaluate(() => window.scrollTo(0, 900));
    await expect(page.getByText('Mulai dari')).toBeVisible();
  });
});
