import path from 'node:path';
import { expect, test } from '@playwright/test';
import { loginAs, logout } from './helpers';

const axePath = path.join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js');

interface AxeViolation {
  id: string;
  impact?: string;
  description: string;
  nodes: Array<{ html: string; target: string[] }>;
}

async function runAxeOnCurrentPage(page: import('@playwright/test').Page) {
  await page.addScriptTag({ path: axePath });
  const results = await page.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: { run: (ctx: Document, opts?: object) => Promise<{ violations: AxeViolation[] }> };
      }
    ).axe;
    return axe.run(document, {
      runOnly: {
        type: 'tag',
        values: ['wcag2a', 'wcag2aa', 'wcag21aa'],
      },
    });
  });
  return results.violations;
}

test.describe('Audit aksesibilitas (axe) & performa/stabilitas layout', () => {
  test('halaman publik dan halaman 404 lolos audit axe WCAG 2.1 AA tanpa pelanggaran kritis/serius', async ({
    page,
  }) => {
    // Sembilan halaman, masing-masing menunggu networkidle; server dev bisa lambat saat kompilasi.
    test.slow();
    for (const url of [
      '/',
      '/venue/onosant-tennis-court',
      '/styleguide',
      '/masuk',
      '/daftar',
      '/daftar-venue',
      '/cek-pesanan',
      '/kebijakan-privasi',
      '/halaman-tidak-ada',
    ]) {
      await page.goto(url, { waitUntil: 'load' });
      // Dev server + HMR membuat networkidle tidak pernah stabil; cukup tunggu render singkat.
      await page.waitForTimeout(500);
      const violations = await runAxeOnCurrentPage(page);
      const seriousOrCritical = violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );
      expect(
        seriousOrCritical,
        `Pelanggaran axe pada ${url}: ${JSON.stringify(seriousOrCritical, null, 2)}`,
      ).toEqual([]);
    }
  });

  test('dashboard mitra dan admin lolos audit axe WCAG 2.1 AA', async ({ page }) => {
    // Audit /mitra
    await page.goto('/masuk');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));
    await page.waitForLoadState('networkidle');
    const mitraViolations = await runAxeOnCurrentPage(page);
    expect(
      mitraViolations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
    ).toEqual([]);

    // Keluar lalu audit /admin
    await logout(page);

    await page.goto('/masuk');
    await loginAs(page, 'admin');
    await page.waitForURL((u) => u.pathname.startsWith('/admin'));
    await page.waitForLoadState('networkidle');
    const adminViolations = await runAxeOnCurrentPage(page);
    expect(
      adminViolations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
    ).toEqual([]);
  });

  test('hero beranda interaktif < 2,5 detik pada simulasi 4G dan bebas layout shift saat slide berganti', async ({
    page,
  }) => {
    const client = await page.context().newCDPSession(page);
    await client.send('Network.enable');
    await client.send('Network.emulateNetworkConditions', {
      offline: false,
      downloadThroughput: (4 * 1024 * 1024) / 8, // 4 Mbps (4G)
      uploadThroughput: (1.5 * 1024 * 1024) / 8,
      latency: 70,
    });

    const startMs = Date.now();
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const heroHeading = page.locator('section[aria-roledescription="carousel"] h1');
    await expect(heroHeading).toBeVisible();
    const interactiveElapsedMs = Date.now() - startMs;
    expect(interactiveElapsedMs).toBeLessThan(2500);

    // Ukur CLS selama perpindahan slide hero
    await page.evaluate(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as unknown as { hadRecentInput?: boolean; value?: number };
          if (!shift.hadRecentInput && typeof shift.value === 'number') {
            (window as unknown as { __cls: number }).__cls += shift.value;
          }
        }
      });
      observer.observe({ type: 'layout-shift', buffered: true });
    });

    const nextBtn = page.getByRole('button', { name: 'Slide berikutnya' });
    await nextBtn.click();
    await page.waitForTimeout(700);
    await nextBtn.click();
    await page.waitForTimeout(700);

    const clsValue = await page.evaluate(() => (window as unknown as { __cls: number }).__cls ?? 0);
    expect(clsValue).toBeLessThan(0.05);
  });
});
