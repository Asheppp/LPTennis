import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { loginAs, logout } from './helpers';

const env = (k: string) => process.env[k]?.trim() ?? '';

test.describe('Akun dan penjagaan halaman', () => {
  test('mitra masuk lalu membuka Dashboard Mitra', async ({ page }) => {
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));

    await expect(page.getByRole('heading', { level: 1 })).toContainText('OnoSant');

    await page
      .getByRole('navigation', { name: 'Menu dashboard mitra' })
      .getByRole('link', { name: 'Antrian konfirmasi' })
      .click();
    await page.waitForURL((u) => u.searchParams.get('tab') === 'antrian');
    await expect(page.getByRole('heading', { name: 'Antrian konfirmasi' })).toBeVisible();
  });

  test('akun mitra tidak bisa membuka dashboard admin', async ({ page }) => {
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));

    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Halaman ini untuk admin' })).toBeVisible();
  });

  test('semua tab dashboard mitra termuat dari Supabase', async ({ page }) => {
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));

    const nav = page.getByRole('navigation', { name: 'Menu dashboard mitra' });
    for (const [tautan, judul] of [
      ['Semua booking', 'Semua booking'],
      ['Pembayaran', 'Riwayat pembayaran'],
      ['Lapangan & harga', 'Lapangan & harga'],
      ['Profil venue & foto', 'Profil venue'],
      ['Jadwal & check-in', 'Papan jadwal'],
    ] as const) {
      await nav.getByRole('link', { name: tautan, exact: true }).click();
      await expect(page.getByRole('heading', { name: judul })).toBeVisible();
      await expect(page.getByText('Gagal memuat data.')).toHaveCount(0);
    }
  });

  test('keluar mengakhiri sesi dan header kembali menampilkan Masuk', async ({ page }) => {
    await page.goto('/masuk?callbackUrl=%2Fmitra');
    await loginAs(page, 'mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/mitra'));

    await logout(page);
    await expect(page.getByRole('link', { name: 'Masuk', exact: true }).first()).toBeVisible();

    // Halaman mitra kembali dijaga: diarahkan ke halaman masuk.
    await page.goto('/mitra');
    await page.waitForURL((u) => u.pathname.startsWith('/masuk'));
  });

  test('halaman /akun tanpa login diarahkan ke /masuk tab Pemain', async ({ page }) => {
    await page.goto('/akun');
    await page.waitForURL((u) => u.pathname.startsWith('/masuk'));
    await expect(page.getByRole('tab', { name: 'Pemain', selected: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Kirim tautan masuk' })).toBeVisible();
    // Tombol Google hanya tampil bila NEXT_PUBLIC_LOGIN_GOOGLE=1 (provider aktif di Supabase).
    await expect(page.getByRole('button', { name: 'Lanjutkan dengan Google' })).toHaveCount(
      env('NEXT_PUBLIC_LOGIN_GOOGLE') === '1' ? 1 : 0,
    );
  });

  test('pemain masuk lewat magic link, tautkan WA booking tamu, dan autofill checkout', async ({
    page,
  }) => {
    test.skip(!env('SUPABASE_SECRET_KEY'), 'Butuh SUPABASE_SECRET_KEY untuk uji magic link.');
    // Alur panjang (booking → magic link → tautkan WA → halaman venue) di dev server.
    test.slow();
    const service = createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SECRET_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const email = `pemain-e2e-${Date.now().toString(36)}@example.com`;
    const noWa = `62899002${String(Date.now()).slice(-5)}`;
    let userId: string | null = null;
    let bookingKode: string | null = null;

    try {
      // Bersihkan sisa data uji `62899002%` bila putaran sebelumnya terputus.
      const { data: lama } = await service
        .from('customers')
        .select('id')
        .like('no_wa', '62899002%');
      const lamaIds = (lama ?? []).map((c) => c.id);
      if (lamaIds.length > 0) {
        await service.from('bookings').delete().in('customer_id', lamaIds);
        await service.from('customers').delete().in('id', lamaIds);
      }

      // Buat booking tamu terlebih dahulu.
      const { data: v } = await service
        .from('venues')
        .select('id, courts(id)')
        .eq('slug', 'onosant-tennis-court')
        .single();
      const courtId = (v?.courts as Array<{ id: string }> | undefined)?.[0]?.id;
      expect(v?.id && courtId).toBeTruthy();

      const wib = new Date(Date.now() + 7 * 3600_000);
      wib.setUTCDate(wib.getUTCDate() + 6);
      const tanggal = wib.toISOString().slice(0, 10);

      const { data: b, error: errBooking } = await service.rpc('create_booking', {
        p_venue: v!.id,
        p_court: courtId!,
        p_tanggal: tanggal,
        p_jam_mulai: 10,
        p_durasi: 1,
        p_nama: 'Pemain E2E Tamu',
        p_no_wa: noWa,
      });
      expect(errBooking).toBeNull();
      bookingKode = b?.[0]?.kode ?? null;
      expect(bookingKode).toBeTruthy();

      // Buat magic link lewat Admin API lalu buka rute callback aplikasi.
      const { data: linkData, error: errLink } = await service.auth.admin.generateLink({
        type: 'magiclink',
        email,
      });
      expect(errLink).toBeNull();
      userId = linkData.user?.id ?? null;
      const hashedToken = linkData.properties?.hashed_token ?? '';
      const tipe = linkData.properties?.verification_type ?? 'magiclink';
      expect(userId && hashedToken).toBeTruthy();

      await page.goto(
        `/auth/callback/?token_hash=${encodeURIComponent(hashedToken)}&type=${encodeURIComponent(tipe)}`,
      );
      await page.waitForURL((u) => u.pathname.replace(/\/$/, '') === '/akun', { timeout: 60_000 });
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Halo,');

      // Ubah nama profil.
      await page.getByLabel('Nama lengkap').fill('Budi Tenis');
      await page.getByRole('button', { name: 'Simpan nama' }).click();
      await expect(page.getByText('Nama tersimpan.')).toBeVisible();

      // Tautkan nomor WA dengan kode demo (simulasi).
      await page.getByLabel('Nomor WhatsApp').fill(`0${noWa.slice(2)}`);
      await page.getByRole('button', { name: 'Kirim kode verifikasi' }).click();
      const kodeDemo = (await page.getByTestId('kode-wa-demo').innerText()).trim();
      expect(kodeDemo).toMatch(/^\d{6}$/);

      await page.getByLabel('Kode verifikasi (6 digit)').fill(kodeDemo);
      await page.getByRole('button', { name: 'Verifikasi & tautkan' }).click();
      // Tampilan berganti setelah router.refresh() merender ulang /akun di server (dev bisa > 5 dtk).
      await expect(page.getByTestId('nomor-wa-tertaut')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId('daftar-booking-saya')).toContainText(bookingKode!);

      // Kunjungi halaman venue → form booking terisi otomatis.
      await page.goto('/venue/onosant-tennis-court');
      await expect(page.getByLabel('Nama lengkap')).toHaveValue('Budi Tenis', { timeout: 15_000 });
      await expect(page.getByRole('textbox', { name: 'Nomor WhatsApp' })).toHaveValue(
        `0${noWa.slice(2)}`,
      );
      await expect(page.getByLabel('Email (opsional)')).toHaveValue(email);
    } finally {
      if (bookingKode) {
        await service.from('analytics_events').delete().eq('properti->>kode', bookingKode);
        await service.from('bookings').delete().eq('kode', bookingKode);
      }
      await service.from('customers').delete().eq('no_wa', noWa);
      if (userId) await service.auth.admin.deleteUser(userId);
    }
  });
});
