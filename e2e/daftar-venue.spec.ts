import { loadEnvConfig } from '@next/env';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';

loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
const secretKey = process.env.SUPABASE_SECRET_KEY?.trim() ?? '';
const configured = Boolean(supabaseUrl && secretKey);

const PREFIX_VENUE = 'Uji E2E Pengajuan';

async function bersihkan(service: SupabaseClient) {
  await service.from('venue_applications').delete().like('nama_venue', `${PREFIX_VENUE}%`);
}

test.describe('Daftarkan venue (Supabase)', () => {
  test.skip(!configured, 'Butuh .env.local Supabase untuk tes E2E pendaftaran venue.');

  let service: SupabaseClient;

  test.beforeAll(async () => {
    service = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await bersihkan(service);
  });

  test.afterAll(async () => {
    if (service) await bersihkan(service);
  });

  test('formulir menulis venue_applications, dan pengajuan ganda ditolak', async ({ page }) => {
    // IP uji acak supaya rate limit (3 per jam per IP) tidak terbawa dari putaran tes sebelumnya.
    await page.setExtraHTTPHeaders({
      'x-forwarded-for': `10.${Date.now() % 250}.${Math.floor(Math.random() * 250)}.7`,
    });
    const namaVenue = `${PREFIX_VENUE} ${Date.now().toString(36)}`;

    async function isiDanKirim() {
      await page.goto('/daftar-venue');
      await page.getByLabel('Nama lengkap').fill('Pengelola Uji');
      await page.getByLabel('Nomor WhatsApp').fill('0812-0000-1111');
      await page.getByLabel('Email').fill('pengelola@contoh.test');
      await page.getByLabel('Nama venue').fill(namaVenue);
      await page.getByLabel('Kecamatan').selectOption('Tembalang');
      await page.getByLabel('Jumlah lapangan').fill('3');
      await page.getByLabel('Alamat lengkap').fill('Jl. Contoh Uji No. 1');
      await page.getByLabel('Saya pemilik atau pengelola resmi venue ini.').check();
      // Tunggu token Turnstile (kunci uji Cloudflare selalu lolos) sebelum mengirim.
      await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue('', {
        timeout: 20_000,
      });
      await page.getByRole('button', { name: 'Kirim pengajuan' }).click();
    }

    await isiDanKirim();
    await expect(page.getByRole('heading', { name: 'Pengajuan terkirim' })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText('Mode demo')).toHaveCount(0);

    const { data, error } = await service
      .from('venue_applications')
      .select('nama_pemilik, no_wa, email, kecamatan, jumlah_lapangan, status')
      .eq('nama_venue', namaVenue);
    expect(error).toBeNull();
    expect(data).toEqual([
      {
        nama_pemilik: 'Pengelola Uji',
        no_wa: '6281200001111',
        email: 'pengelola@contoh.test',
        kecamatan: 'Tembalang',
        jumlah_lapangan: 3,
        status: 'menunggu',
      },
    ]);

    await isiDanKirim();
    await expect(page.locator('form [role="alert"]')).toContainText('sudah diajukan', {
      timeout: 10_000,
    });
  });
});
