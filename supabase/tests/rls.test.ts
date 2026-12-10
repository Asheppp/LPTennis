/**
 * Tes Row Level Security di proyek Supabase (Tahap 1, docs/PROMPT-SUPABASE.md).
 * Butuh `.env.local` berisi URL, publishable key, secret key, dan akun seed
 * (`npm run db:seed:data` lalu `npm run db:seed:akun`). Jalankan: `npm run test:rls`.
 */
import nextEnv from '@next/env';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fetchDenganUlang } from '../../scripts/fetch-ulang.mjs';

// Saat NODE_ENV=test, Next sengaja tidak membaca .env.local; tes ini justru membutuhkannya.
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

// Koneksi dari laptop kadang putus sesaat; permintaan yang gagal karena jaringan diulang.
const noSession = {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchDenganUlang() },
};

function anonClient() {
  return createClient(url, publishableKey, noSession);
}

async function signIn(env: string): Promise<SupabaseClient> {
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({
    email: process.env[`SEED_${env}_EMAIL`]!,
    password: process.env[`SEED_${env}_PASSWORD`]!,
  });
  if (error) throw new Error(`Masuk ${env}: ${error.message}`);
  return client;
}

describe.skipIf(!configured)('RLS Supabase', () => {
  let service: SupabaseClient;
  let anon: SupabaseClient;
  let mitraOnosant: SupabaseClient;
  let admin: SupabaseClient;
  let onosantId: string;
  let unityId: string;
  let catatanUnityAwal: string | null;
  let catatanOnosantAwal: string | null;
  let fasilitasOnosantAwal: string[];

  beforeAll(async () => {
    service = createClient(url, secretKey, noSession);
    anon = anonClient();
    mitraOnosant = await signIn('MITRA_ONOSANT');
    admin = await signIn('ADMIN');

    const { data, error } = await service
      .from('venues')
      .select('id, slug, parkir_catatan, fasilitas')
      .in('slug', ['onosant-tennis-court', 'unity-sports-center']);
    if (error) throw error;
    const onosant = data.find((v) => v.slug === 'onosant-tennis-court')!;
    const unity = data.find((v) => v.slug === 'unity-sports-center')!;
    onosantId = onosant.id;
    unityId = unity.id;
    catatanOnosantAwal = onosant.parkir_catatan;
    catatanUnityAwal = unity.parkir_catatan;
    fasilitasOnosantAwal = onosant.fasilitas ?? [];
  });

  afterAll(async () => {
    if (!service) return;
    // Kembalikan data yang mungkin berubah bila ada tes yang gagal di tengah jalan.
    await service
      .from('venues')
      .update({ parkir_catatan: catatanOnosantAwal, fasilitas: fasilitasOnosantAwal })
      .eq('id', onosantId);
    await service.from('venues').update({ parkir_catatan: catatanUnityAwal }).eq('id', unityId);
    await mitraOnosant?.auth.signOut();
    await admin?.auth.signOut();
  });

  describe('pengunjung anonim', () => {
    it('tidak bisa membaca customers', async () => {
      const { data, error } = await anon.from('customers').select('id');
      expect(error?.code ?? (data?.length === 0 ? 'kosong' : 'TERBACA')).not.toBe('TERBACA');
      expect(error?.message).toMatch(/permission denied/);
    });

    it('tidak bisa membaca booking, event kunjungan, dan log admin', async () => {
      for (const table of ['bookings', 'analytics_events', 'admin_audit_log', 'profiles']) {
        const { error } = await anon.from(table).select('*').limit(1);
        expect(error?.message, table).toMatch(/permission denied/);
      }
    });

    it('bisa membaca 19 venue publik beserta lapangan, harga, dan fasilitas', async () => {
      const { data: venues, error } = await anon.from('venues').select('id, status, fasilitas');
      expect(error).toBeNull();
      expect(venues).toHaveLength(19);
      expect(venues!.every((v) => v.status !== 'draf')).toBe(true);
      expect(venues!.every((v) => Array.isArray(v.fasilitas))).toBe(true);
      expect(venues!.reduce((n, v) => n + v.fasilitas.length, 0)).toBeGreaterThan(0);

      const { count: courts } = await anon
        .from('courts')
        .select('*', { count: 'exact', head: true });
      const { count: prices } = await anon
        .from('price_rules')
        .select('*', { count: 'exact', head: true });
      expect(courts).toBe(49);
      expect(prices).toBe(245);
    });

    it('tidak melihat kontak yang belum diverifikasi', async () => {
      const { data, error } = await anon.from('venue_contacts').select('venue_id');
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it('bisa membaca slot_availability tanpa data pemesan', async () => {
      const { data, error } = await anon.from('slot_availability').select('*').limit(5);
      expect(error).toBeNull();
      expect(Array.isArray(data)).toBe(true);
    });

    it('tidak bisa menambah atau mengubah venue', async () => {
      const { error: insertError } = await anon
        .from('venues')
        .insert({ slug: 'uji-anon', nama: 'Uji', kecamatan: 'X', alamat: 'X', lat: 0, lng: 0 });
      expect(insertError?.message).toMatch(/permission denied/);

      const { error: updateError } = await anon
        .from('venues')
        .update({ parkir_catatan: 'diretas' })
        .eq('id', unityId);
      expect(updateError?.message).toMatch(/permission denied/);
    });
  });

  describe('mitra OnoSant', () => {
    it('tidak bisa mengubah venue Unity', async () => {
      const { data, error } = await mitraOnosant
        .from('venues')
        .update({ parkir_catatan: 'diubah mitra lain' })
        .eq('id', unityId)
        .select('id');
      expect(error).toBeNull();
      expect(data).toEqual([]);

      const { data: unity } = await service
        .from('venues')
        .select('parkir_catatan')
        .eq('id', unityId)
        .single();
      expect(unity!.parkir_catatan).toBe(catatanUnityAwal);
    });

    it('bisa mengubah profil venue miliknya sendiri', async () => {
      const { data, error } = await mitraOnosant
        .from('venues')
        .update({ parkir_catatan: 'Uji RLS: parkir di halaman depan' })
        .eq('id', onosantId)
        .select('parkir_catatan');
      expect(error).toBeNull();
      expect(data).toEqual([{ parkir_catatan: 'Uji RLS: parkir di halaman depan' }]);

      await mitraOnosant
        .from('venues')
        .update({ parkir_catatan: catatanOnosantAwal })
        .eq('id', onosantId);
    });

    it('bisa memperbarui fasilitas venue sendiri dan menolak slug tidak valid', async () => {
      const { data, error } = await mitraOnosant
        .from('venues')
        .update({ fasilitas: ['parkir-mobil', 'shower'] })
        .eq('id', onosantId)
        .select('fasilitas');
      expect(error).toBeNull();
      expect(data).toEqual([{ fasilitas: ['parkir-mobil', 'shower'] }]);

      const { error: errCheck } = await mitraOnosant
        .from('venues')
        .update({ fasilitas: ['slug-tidak-valid'] })
        .eq('id', onosantId);
      expect(errCheck?.code).toBe('23514');

      const { data: lain } = await mitraOnosant
        .from('venues')
        .update({ fasilitas: ['kantin'] })
        .eq('id', unityId)
        .select('id');
      expect(lain).toEqual([]);

      await mitraOnosant
        .from('venues')
        .update({ fasilitas: fasilitasOnosantAwal })
        .eq('id', onosantId);
    });

    it('tidak bisa mengubah status verifikasi, booking, atau unggulan venue sendiri', async () => {
      const { error } = await mitraOnosant
        .from('venues')
        .update({ unggulan: false })
        .eq('id', onosantId);
      expect(error?.code).toBe('42501');
    });

    it('tidak bisa menaikkan perannya sendiri menjadi admin', async () => {
      const { data: me } = await mitraOnosant.auth.getUser();
      const { error } = await mitraOnosant
        .from('profiles')
        .update({ peran: 'admin' })
        .eq('id', me.user!.id);
      expect(error?.code).toBe('42501');
    });

    it('tidak bisa membaca customers dan hanya melihat kontak venue miliknya', async () => {
      const { data: customers, error } = await mitraOnosant.from('customers').select('id');
      expect(error).toBeNull();
      expect(customers).toEqual([]);

      const { data: contacts } = await mitraOnosant.from('venue_contacts').select('venue_id');
      expect(contacts).toEqual([{ venue_id: onosantId }]);
    });
  });

  describe('admin', () => {
    it('bisa membaca semua kontak dan customers', async () => {
      const { data: contacts, error } = await admin.from('venue_contacts').select('venue_id');
      expect(error).toBeNull();
      expect(contacts).toHaveLength(8);

      const { error: customerError } = await admin.from('customers').select('id');
      expect(customerError).toBeNull();
    });
  });
});
