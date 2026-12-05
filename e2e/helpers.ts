import type { Page } from '@playwright/test';

/** Akun bawaan: username sesuai peran, kata sandi = username + "123". */
export type DemoRole = 'pemain' | 'mitra' | 'admin';

/** Isi formulir /masuk (halaman harus sudah terbuka) lalu kirim. */
export async function loginAs(page: Page, role: DemoRole) {
  await page.getByLabel('Username').fill(role);
  await page.getByLabel('Kata sandi').fill(`${role}123`);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
}
