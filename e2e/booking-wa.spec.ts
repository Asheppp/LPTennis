import { loadEnvConfig } from '@next/env';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { expect, test, type Page } from '@playwright/test';

loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
const secretKey = process.env.SUPABASE_SECRET_KEY?.trim() ?? '';
const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim() ?? '';
const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim() ?? '';
const configured = Boolean(
  supabaseUrl && publishableKey && secretKey && adminEmail && adminPassword,
);

const PREFIX_WA = '628990009';

async function bersihkanBookingUji(service: SupabaseClient) {
  const { data: pemesan } = await service
    .from('customers')
    .select('id')
    .like('no_wa', `${PREFIX_WA}%`);
  const ids = (pemesan ?? []).map((c) => c.id);
  if (ids.length === 0) return;
  const { data: bookings } = await service.from('bookings').select('kode').in('customer_id', ids);
  for (const b of bookings ?? []) {
    await service.from('analytics_events').delete().eq('properti->>kode', b.kode);
  }
  await service.from('bookings').delete().in('customer_id', ids);
  await service.from('customers').delete().in('id', ids);
}

async function ajukanDiVenue(
  page: Page,
  opsi: { durasi: 1 | 2; nama: string; noWa: string },
): Promise<{ jamLabel: string; kode: string }> {
  await page.goto('/venue/onosant-tennis-court/');
  // Pilih H+2 supaya semua jam dari pagi tersedia.
  await page.getByRole('group', { name: 'Pilih tanggal' }).getByRole('button').nth(2).click();

  const freeSlots = page.locator('#pilih-jadwal button[aria-label^="Jam "][aria-pressed="false"]');
  await expect(freeSlots.first()).toBeVisible();
  const jamLabel = ((await freeSlots.first().getAttribute('aria-label')) ?? '')
    .split(',')[0]!
    .trim();
  await freeSlots.first().click();

  await page
    .getByRole('group', { name: 'Durasi main' })
    .getByRole('button', { name: new RegExp(`^${opsi.durasi} jam`) })
    .click();

  await page.locator('input[name="pemesanNama"]').fill(opsi.nama);
  await page.locator('input[name="pemesanNoWa"]').fill(opsi.noWa);
  await page.locator('input[name="persetujuan"]').check();

  // Tunggu Turnstile test widget selesai, lalu kirim booking.
  await expect(page.getByTestId('turnstile')).toBeVisible();
  await expect(async () => {
    await page.locator('#booking-submit-button').click();
    await expect(page).toHaveURL(/\/booking\/LPT-[A-Z0-9]+\/?\?t=/, { timeout: 5_000 });
  }).toPass({ timeout: 25_000, intervals: [1500, 2000, 2500] });

  const kode = (await page.getByTestId('kode-booking').textContent())!.trim();
  return { jamLabel, kode };
}

test.describe('Alur booking WhatsApp (Supabase, viewport HP)', () => {
  test.skip(!configured, 'Butuh .env.local Supabase + akun SEED_ADMIN untuk tes E2E booking.');
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  let service: SupabaseClient;
  let admin: SupabaseClient;

  test.beforeAll(async () => {
    const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
    service = createClient(supabaseUrl, secretKey, noSession);
    admin = createClient(supabaseUrl, publishableKey, noSession);
    const { error } = await admin.auth.signInWithPassword({
      email: adminEmail,
      password: adminPassword,
    });
    if (error) throw new Error(`Gagal login admin uji: ${error.message}`);
    await bersihkanBookingUji(service);
  });

  test.afterAll(async () => {
    if (service) await bersihkanBookingUji(service);
    await admin?.auth.signOut();
  });

  test('pilih jam + durasi → konfirmasi WA → konfirmasi & lunas admin → e-tiket QR', async ({
    page,
  }) => {
    const { kode } = await ajukanDiVenue(page, {
      durasi: 2,
      nama: 'Raka Uji WA',
      noWa: '08990009901',
    });

    await expect(page.getByTestId('status-booking')).toHaveText('Menunggu konfirmasi');
    await expect(page.getByTestId('hitung-mundur')).toBeVisible();

    const waBtn = page.getByTestId('tombol-wa');
    await expect(waBtn).toBeVisible();
    const href = (await waBtn.getAttribute('href'))!;
    expect(href).toMatch(/^https:\/\/wa\.me\/62[0-9]+\?text=/);
    expect(new URL(href).searchParams.get('text')).toContain(kode);

    await page.screenshot({
      path: 'C:/Users/Lenovo/.gemini/antigravity/brain/f02ec006-4f1f-4f65-88a8-ba90f113ad78/wa-confirmation.png',
      fullPage: true,
    });

    // Admin mengonfirmasi ketersediaan slot.
    const { error: confirmErr } = await admin.rpc('confirm_booking', { p_kode: kode });
    expect(confirmErr).toBeNull();
    await page.reload();
    await expect(page.getByTestId('status-booking')).toHaveText('Menunggu pembayaran');
    await expect(
      page.getByRole('heading', { name: /Admin sudah konfirmasi, cek WhatsApp untuk cara bayar/i }),
    ).toBeVisible();

    // Admin menandai lunas.
    const { data: row } = await service.from('bookings').select('total').eq('kode', kode).single();
    const { error: paidErr } = await admin.rpc('mark_paid', {
      p_kode: kode,
      p_metode: 'transfer',
      p_jumlah: row!.total,
      p_referensi: 'Uji E2E HP',
    });
    expect(paidErr).toBeNull();
    await page.reload();
    await expect(page.getByTestId('status-booking')).toHaveText('Lunas');

    await page.getByRole('link', { name: 'Lihat e-tiket' }).click();
    await expect(page).toHaveURL(new RegExp(`/tiket/${kode}/?\\?t=`));
    await expect(page.getByTestId('kode-tiket')).toHaveText(kode);
    await expect(page.getByAltText(`Kode QR e-tiket ${kode}`)).toBeVisible();
  });

  test('pemain membatalkan booking dari Cek pesanan dan jam kembali kosong', async ({ page }) => {
    const wa = '08990009902';
    const { jamLabel, kode } = await ajukanDiVenue(page, {
      durasi: 1,
      nama: 'Sari Batal WA',
      noWa: wa,
    });

    await page.goto('/cek-pesanan');
    await page.locator('input[name="kode"]').fill(kode);
    await page.locator('input[name="noWa"]').fill(wa);
    await page.getByRole('button', { name: 'Cek pesanan' }).click();

    await expect(page.getByTestId('kode-booking')).toHaveText(kode);
    await page.getByRole('button', { name: 'Batalkan booking' }).click();
    await page.getByRole('button', { name: 'Ya, batalkan booking' }).click();
    await expect(page.getByTestId('status-booking')).toHaveText('Dibatalkan');

    // Jam yang dibatalkan kembali bisa dipilih di halaman venue.
    await page.goto('/venue/onosant-tennis-court/');
    await page.getByRole('group', { name: 'Pilih tanggal' }).getByRole('button').nth(2).click();
    const slotBtn = page.locator(`#pilih-jadwal button[aria-label^="${jamLabel}"]`).first();
    await expect(slotBtn).toBeEnabled();
    await expect(slotBtn).toHaveAttribute('aria-pressed', 'false');
  });

  test('bar bawah HP: total sama dengan ringkasan, validasi nama, tersembunyi di tombol utama', async ({
    page,
  }) => {
    await page.goto('/venue/onosant-tennis-court/');
    await page.getByRole('group', { name: 'Pilih tanggal' }).getByRole('button').nth(2).click();
    await page
      .locator('#pilih-jadwal button[aria-label^="Jam "][aria-pressed="false"]')
      .first()
      .click();

    const bar = page.getByTestId('mobile-booking-bar');
    await page.getByRole('heading', { name: '3. Pilih jam mulai' }).scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute('aria-hidden', 'false');

    const barBox = await bar.boundingBox();
    const viewport = page.viewportSize()!;
    expect(barBox).not.toBeNull();
    expect(Math.abs(barBox!.y + barBox!.height - viewport.height)).toBeLessThanOrEqual(1);

    const summaryTotal = (await page.getByTestId('summary-total').textContent())!.trim();
    await expect(bar).toContainText(summaryTotal);

    // Tekan Booking Sekarang di bar dengan nama kosong → fokus ke field nama.
    await bar.getByRole('button', { name: 'Booking Sekarang' }).click();
    await expect(page.locator('input[name="pemesanNama"]')).toBeFocused();

    // Bar disembunyikan saat tombol Booking Sekarang utama terlihat.
    await page.locator('#booking-submit-button').scrollIntoViewIfNeeded();
    await expect(bar).toHaveAttribute('aria-hidden', 'true');
  });
});
