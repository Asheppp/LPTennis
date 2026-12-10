/**
 * Tes database untuk akun pemain opsional (Tahap 7, PRD F-12):
 * verifikasi WA 6 digit, penautan booking tamu, proteksi nomor milik akun lain, dan lepas WA.
 * Jalankan: `npm run test:rls`.
 */
import nextEnv from '@next/env';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fetchDenganUlang } from '../../scripts/fetch-ulang.mjs';

{
  const env = process.env as Record<string, string | undefined>;
  const mode = env.NODE_ENV;
  env.NODE_ENV = 'development';
  nextEnv.loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });
  env.NODE_ENV = mode;
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secretKey = process.env.SUPABASE_SECRET_KEY!;
const configured = Boolean(url && publishableKey && secretKey);

const opsi = {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchDenganUlang() },
};

function tanggalUji(): string {
  const wib = new Date(Date.now() + 7 * 3600_000);
  wib.setUTCDate(wib.getUTCDate() + 6);
  return wib.toISOString().slice(0, 10);
}

describe.skipIf(!configured)('Akun pemain opsional (RPC pemain_*)', () => {
  let service: SupabaseClient;
  let pemainA: { id: string; client: SupabaseClient };
  let pemainB: { id: string; client: SupabaseClient };
  let mitra: SupabaseClient;
  const noWaUji = '6289900198765';
  let bookingKode: string | null = null;

  async function buatPemain(label: string) {
    const email = `pemain-${label}-${Date.now().toString(36)}@example.com`;
    const password = `Uji-${Date.now()}-${label}!`;
    const { data, error } = await service.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw error ?? new Error('Gagal buat akun pemain uji');
    const client = createClient(url, publishableKey, opsi);
    const masuk = await client.auth.signInWithPassword({ email, password });
    if (masuk.error) throw masuk.error;
    return { id: data.user.id, client };
  }

  beforeAll(async () => {
    service = createClient(url, secretKey, opsi);
    pemainA = await buatPemain('a');
    pemainB = await buatPemain('b');

    mitra = createClient(url, publishableKey, opsi);
    const masukMitra = await mitra.auth.signInWithPassword({
      email: process.env.SEED_MITRA_ONOSANT_EMAIL!,
      password: process.env.SEED_MITRA_ONOSANT_PASSWORD!,
    });
    if (masukMitra.error) throw masukMitra.error;

    // Buat 1 booking tamu dengan nomor WA uji agar nanti bisa ditautkan.
    const { data: v } = await service
      .from('venues')
      .select('id, courts(id)')
      .eq('slug', 'onosant-tennis-court')
      .single();
    const courtId = (v?.courts as Array<{ id: string }> | undefined)?.[0]?.id;
    if (!v?.id || !courtId) throw new Error('Venue uji tidak ditemukan');

    const { data: dibuat, error } = await service.rpc('create_booking', {
      p_venue: v.id,
      p_court: courtId,
      p_tanggal: tanggalUji(),
      p_jam_mulai: 9,
      p_durasi: 1,
      p_nama: 'Pemain Tamu Uji',
      p_no_wa: noWaUji,
    });
    if (error || !dibuat?.[0]) throw error ?? new Error('Gagal membuat booking tamu uji');
    bookingKode = dibuat[0].kode;
  });

  afterAll(async () => {
    if (!service) return;
    if (bookingKode) {
      await service.from('analytics_events').delete().eq('properti->>kode', bookingKode);
      await service.from('bookings').delete().eq('kode', bookingKode);
    }
    await service.from('customers').delete().eq('no_wa', noWaUji);
    for (const p of [pemainA, pemainB]) {
      if (p) {
        await p.client.auth.signOut({ scope: 'local' });
        await service.auth.admin.deleteUser(p.id);
      }
    }
    if (mitra) await mitra.auth.signOut({ scope: 'local' });
  });

  it('tabel wa_verifikasi dan pembuatan kode tidak bisa diakses langsung dari klien', async () => {
    const baca = await pemainA.client.from('wa_verifikasi').select('*');
    expect(baca.error).not.toBeNull();

    const minta = await pemainA.client.rpc('pemain_minta_kode_wa', {
      p_user: pemainA.id,
      p_no_wa: noWaUji,
    });
    expect(minta.error).not.toBeNull();

    // Mitra tidak bisa memakai RPC khusus pemain.
    const profilMitra = await mitra.rpc('pemain_profil');
    expect(profilMitra.error?.message).toBe('TIDAK_BERHAK');
  });

  it('verifikasi kode menautkan booking tamu, mencegah klaim akun lain, dan tetap tampil saat batal', async () => {
    // Awalnya belum ada nomor WA dan belum ada booking di akun A.
    const awal = await pemainA.client.rpc('pemain_profil');
    expect(awal.error).toBeNull();
    expect((awal.data as { no_wa: string | null }).no_wa).toBeNull();
    expect((await pemainA.client.rpc('pemain_booking_saya')).data).toEqual([]);

    // Server membuat kode 6 digit untuk pemain A.
    const minta = await service.rpc('pemain_minta_kode_wa', {
      p_user: pemainA.id,
      p_no_wa: '0899-0019-8765',
    });
    expect(minta.error).toBeNull();
    const kode = minta.data?.[0]?.kode as string;
    expect(kode).toMatch(/^\d{6}$/);

    // Kode salah mengurangi sisa percobaan tanpa melempar error.
    const salah = await pemainA.client.rpc('pemain_tautkan_wa', {
      p_kode: kode === '000000' ? '111111' : '000000',
    });
    expect(salah.error).toBeNull();
    expect(salah.data).toEqual({ ok: false, sisa_percobaan: 4 });

    // Kode benar menautkan booking tamu ke akun A.
    const benar = await pemainA.client.rpc('pemain_tautkan_wa', { p_kode: kode });
    expect(benar.error).toBeNull();
    expect(benar.data).toMatchObject({ ok: true, no_wa: noWaUji, jumlah_booking: 1 });

    // Akun B tidak boleh mengklaim nomor yang sudah tertaut ke akun A.
    const rebut = await service.rpc('pemain_minta_kode_wa', {
      p_user: pemainB.id,
      p_no_wa: noWaUji,
    });
    expect(rebut.error?.message).toBe('WA_SUDAH_DITAUTKAN');

    // Riwayat booking muncul di akun A lengkap dengan jam dan durasi.
    const daftar = await pemainA.client.rpc('pemain_booking_saya');
    expect(daftar.error).toBeNull();
    const items = daftar.data as Array<{
      kode: string;
      status: string;
      jam_mulai: number;
      durasi: number;
    }>;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kode: bookingKode,
      status: 'menunggu_konfirmasi',
      jam_mulai: 9,
      durasi: 1,
    });

    // Setelah dibatalkan (slot dihapus), jam_mulai dan durasi tetap ada di riwayat.
    const batal = await service.rpc('cancel_booking', {
      p_kode: bookingKode!,
      p_no_wa: noWaUji,
    });
    expect(batal.error).toBeNull();

    const setelahBatal = (await pemainA.client.rpc('pemain_booking_saya')).data as Array<{
      kode: string;
      status: string;
      jam_mulai: number;
      durasi: number;
    }>;
    expect(setelahBatal[0]).toMatchObject({
      kode: bookingKode,
      status: 'batal',
      jam_mulai: 9,
      durasi: 1,
    });

    // Lepas nomor WA: profil kosong lagi, booking tamu tetap utuh di database.
    expect((await pemainA.client.rpc('pemain_lepas_wa')).error).toBeNull();
    expect(((await pemainA.client.rpc('pemain_profil')).data as { no_wa: string | null }).no_wa).toBeNull();
    expect((await pemainA.client.rpc('pemain_booking_saya')).data).toEqual([]);
  });
});
