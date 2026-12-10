/**
 * Tes pencatatan kunjungan (PROMPT-SUPABASE Tahap 5) terhadap proyek Supabase:
 * ringkasan harian, penautan visitor → pemesan, dan izin. Event uji memakai `sumber` unik
 * supaya tidak tercampur dengan kunjungan sungguhan, dan dihapus di akhir.
 */
import nextEnv from '@next/env';
import { randomUUID } from 'node:crypto';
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
const PREFIX_WA = '62899100';
const SUMBER = `uji-analitik-${Date.now().toString(36)}`;

function hariIniWib(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

function tanggalUji(): string {
  const wib = new Date(Date.now() + 7 * 3600_000);
  wib.setUTCDate(wib.getUTCDate() + 6);
  return wib.toISOString().slice(0, 10);
}

describe.skipIf(!configured)('Pencatatan kunjungan', () => {
  let service: SupabaseClient;
  let anon: SupabaseClient;
  let venue: { id: string; court: string };

  async function bersihkan() {
    await service.from('analytics_events').delete().eq('sumber', SUMBER);
    await service.from('daily_stats').delete().eq('sumber', SUMBER);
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

  beforeAll(async () => {
    service = createClient(url, secretKey, opsi);
    anon = createClient(url, publishableKey, opsi);
    const { data, error } = await service
      .from('venues')
      .select('id, courts(id, urutan)')
      .eq('slug', 'onosant-tennis-court')
      .single();
    if (error) throw error;
    venue = { id: data.id, court: data.courts.find((c) => c.urutan === 1)!.id };
    await bersihkan();
  });

  afterAll(async () => {
    if (service) await bersihkan();
  });

  it('refresh_daily_stats meringkas kunjungan, pengunjung unik, dan tampilan per hari', async () => {
    const [v1, v2] = [randomUUID(), randomUUID()];
    const [s1, s2, s3] = [randomUUID(), randomUUID(), randomUUID()];
    const dasar = { sumber: SUMBER, perangkat: 'hp' as const, venue_id: venue.id };
    const { error } = await service.from('analytics_events').insert([
      { ...dasar, nama_event: 'page_view', visitor_id: v1, session_id: s1 },
      { ...dasar, nama_event: 'venue_view', visitor_id: v1, session_id: s1 },
      { ...dasar, nama_event: 'page_view', visitor_id: v1, session_id: s2 },
      { ...dasar, nama_event: 'page_view', visitor_id: v2, session_id: s3 },
      { ...dasar, nama_event: 'venue_view', visitor_id: v2, session_id: s3 },
    ]);
    expect(error).toBeNull();

    const { error: errRefresh } = await service.rpc('refresh_daily_stats', { p_hari: 1 });
    expect(errRefresh).toBeNull();

    const { data } = await service
      .from('daily_stats')
      .select('tanggal, kunjungan, pengunjung_unik, tampilan_halaman, tampilan_venue')
      .eq('sumber', SUMBER);
    expect(data).toEqual([
      {
        tanggal: hariIniWib(),
        kunjungan: 3,
        pengunjung_unik: 2,
        tampilan_halaman: 3,
        tampilan_venue: 2,
      },
    ]);
  });

  it('event sesudah booking dari visitor yang sama ditautkan ke pemesan', async () => {
    const visitor = randomUUID();
    const { data: booking, error } = await service.rpc('create_booking', {
      p_venue: venue.id,
      p_court: venue.court,
      p_tanggal: tanggalUji(),
      p_jam_mulai: 9,
      p_durasi: 1,
      p_nama: 'Pemesan Analitik',
      p_no_wa: `${PREFIX_WA}0001`,
      p_visitor_id: visitor,
      p_session_id: randomUUID(),
    });
    expect(error).toBeNull();
    const { data: b } = await service
      .from('bookings')
      .select('customer_id')
      .eq('kode', booking![0]!.kode)
      .single();

    const { data: event, error: errEvent } = await service
      .from('analytics_events')
      .insert({
        nama_event: 'page_view',
        visitor_id: visitor,
        session_id: randomUUID(),
        sumber: SUMBER,
      })
      .select('customer_id')
      .single();
    expect(errEvent).toBeNull();
    expect(event!.customer_id).toBe(b!.customer_id);
  });

  it('pengunjung anonim tidak bisa menulis/membaca event atau menyegarkan ringkasan', async () => {
    const tulis = await anon
      .from('analytics_events')
      .insert({ nama_event: 'page_view', sumber: SUMBER });
    expect(tulis.error).not.toBeNull();
    const baca = await anon.from('analytics_events').select('id').limit(1);
    expect(baca.data ?? []).toHaveLength(0);
    const segarkan = await anon.rpc('refresh_daily_stats');
    expect(segarkan.error).not.toBeNull();
  });
});
