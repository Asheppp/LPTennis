import path from 'node:path';
import { expect, test } from '@playwright/test';

const axePath = path.join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js');

test.describe('Direktori venue Semarang (info_saja & instansi)', () => {
  test('beranda memfilter venue bisa booking secara default dan menampilkan kartu belum bermitra saat filter dimatikan', async ({
    page,
  }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const toggleChip = page.getByRole('button', { name: 'Hanya yang bisa dibooking' });
    await expect(toggleChip).toHaveAttribute('aria-pressed', 'true');

    // Secara default venue info_saja belum muncul
    await expect(page.getByRole('link', { name: 'OnoSant Tennis Court' })).toHaveCount(0);

    // Matikan filter "Hanya yang bisa dibooking"
    await toggleChip.click();
    await page.waitForURL((u) => u.searchParams.get('booking') === 'semua');

    await expect(toggleChip).toHaveAttribute('aria-pressed', 'false');

    const onosantLink = page.getByRole('link', { name: 'OnoSant Tennis Court' });
    await expect(onosantLink).toBeVisible();

    // Pastikan badge "Belum bermitra" dan tombol "Lihat info" tampil, tanpa harga "Rp"
    const onosantCard = onosantLink.locator('xpath=ancestor::div[contains(@class,"flex w-full")]');
    await expect(onosantCard.getByText('Belum bermitra')).toBeVisible();
    await expect(onosantCard.getByRole('link', { name: 'Lihat info' })).toBeVisible();
    await expect(onosantCard.getByText(/Rp\s?\d/)).toHaveCount(0);
    await expect(onosantCard.getByText(/slot kosong/i)).toHaveCount(0);
  });

  test('halaman detail venue info_saja menyembunyikan form booking & nomor WA serta lolos axe', async ({
    page,
  }) => {
    await page.goto('/venue/onosant-tennis-court');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { name: 'OnoSant Tennis Court' })).toBeVisible();
    await expect(page.getByText('Belum bermitra', { exact: true })).toBeVisible();
    await expect(
      page.getByText(
        'Venue ini belum bergabung dengan LP Tennis, jadi belum bisa dibooking online.',
      ),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Pemilik venue ini? Ajukan pendaftaran' }),
    ).toHaveAttribute('href', '/daftar');

    // Tautan Google Maps wajib menyertakan place_id
    const mapsLink = page.getByRole('link', { name: 'Buka di Google Maps' }).first();
    await expect(mapsLink).toHaveAttribute('href', /query_place_id=ChIJjVVyuBeNcC4RVl4O-7OCBbo/);

    // Tidak ada tombol booking, slot grid, atau tautan WhatsApp pengelola
    await expect(page.getByRole('button', { name: /Lanjut bayar/i })).toHaveCount(0);
    await expect(page.locator('a[href^="https://wa.me/"]')).toHaveCount(0);

    // Audit aksesibilitas axe WCAG 2.1 AA
    await page.addScriptTag({ path: axePath });
    const violations = await page.evaluate(async () => {
      const axe = (
        window as unknown as {
          axe: {
            run: (
              ctx: Document,
              opts?: object,
            ) => Promise<{ violations: Array<{ impact?: string; id: string }> }>;
          };
        }
      ).axe;
      const res = await axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
      });
      return res.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    });
    expect(violations).toEqual([]);
  });

  test('halaman detail venue instansi menampilkan keterangan akses terbatas', async ({ page }) => {
    await page.goto('/venue/lapangan-tenis-jatidiri');
    await page.waitForLoadState('networkidle');

    await expect(page.getByRole('heading', { name: 'Lapangan Tenis Jatidiri' })).toBeVisible();
    await expect(page.getByText('Instansi', { exact: true })).toBeVisible();
    await expect(page.getByText('Lapangan milik instansi, akses bisa terbatas')).toBeVisible();
    await expect(
      page.getByText(
        'Venue ini belum bergabung dengan LP Tennis, jadi belum bisa dibooking online.',
      ),
    ).toBeVisible();
  });
});
