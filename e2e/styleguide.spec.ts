import { expect, test } from '@playwright/test';

test('halaman styleguide menampilkan token dan komponen dasar secara interaktif', async ({
  page,
}) => {
  await page.goto('/styleguide');
  await expect(
    page.getByRole('heading', { name: /Panduan Desain & Komponen LP Tennis/i }),
  ).toBeVisible();
  await expect(page.getByText('© 2026 LP Tennis')).toBeVisible();

  const slot18 = page.getByRole('button', { name: /Jam 18\.00/i });
  await expect(slot18).toHaveAttribute('aria-pressed', 'false');
  await slot18.click();
  await expect(slot18).toHaveAttribute('aria-pressed', 'true');

  const slot17 = page.getByRole('button', { name: /Jam 17\.00/i });
  await expect(slot17).toBeDisabled();
});
