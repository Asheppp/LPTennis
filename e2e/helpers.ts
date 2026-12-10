import type { Page } from '@playwright/test';

/** Akun uji dari `.env.local` (dibuat oleh `npm run db:seed:akun`). */
export type PeranUji = 'mitra' | 'admin';

function kredensial(peran: PeranUji): { email: string; password: string } {
  const email =
    peran === 'admin' ? process.env.SEED_ADMIN_EMAIL : process.env.SEED_MITRA_ONOSANT_EMAIL;
  const password =
    peran === 'admin' ? process.env.SEED_ADMIN_PASSWORD : process.env.SEED_MITRA_ONOSANT_PASSWORD;
  if (!email || !password) {
    throw new Error(
      `Akun uji ${peran} belum diisi. Jalankan npm run db:seed:akun lalu pastikan SEED_* ada di .env.local.`,
    );
  }
  return { email: email.trim(), password: password.trim() };
}

/** Isi formulir /masuk (halaman harus sudah terbuka) lalu kirim. */
export async function loginAs(page: Page, peran: PeranUji) {
  const { email, password } = kredensial(peran);
  const tabStaf = page.getByRole('tab', { name: 'Mitra / Admin' });
  if (await tabStaf.isVisible()) {
    await tabStaf.click();
  }
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Kata sandi').fill(password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
}

/** Keluar lewat tombol di header (desktop). */
export async function logout(page: Page) {
  await page.getByRole('button', { name: 'Keluar' }).first().click();
  await page.waitForURL((u) => u.pathname === '/');
}
