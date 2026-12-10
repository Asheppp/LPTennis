/**
 * Tes RPC booking lewat WhatsApp (PROMPT-BOOKING-WA bagian 5) terhadap proyek Supabase.
 * Memakai tanggal H+5 (WIB), venue OnoSant dan Unity, dan nomor WA uji 62899000xxxx.
 * Semua booking/pemesan uji dihapus di akhir. Jalankan: `npm run test:rls`.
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
const PREFIX_WA = '62899000';

function tanggalUji(): string {
  const wib = new Date(Date.now() + 7 * 3600_000);
  wib.setUTCDate(wib.getUTCDate() + 5);
  return wib.toISOString().slice(0, 10);
}

async function masuk(env: string): Promise<SupabaseClient> {
  const client = createClient(url, publishableKey, opsi);
  const { error } = await client.auth.signInWithPassword({
    email: process.env[`SEED_${env}_EMAIL`]!,
    password: process.env[`SEED_${env}_PASSWORD`]!,
  });
  if (error) throw new Error(`Masuk ${env}: ${error.message}`);
  return client;
}

describe.skipIf(!configured)('RPC booking WhatsApp', () => {
  let service: SupabaseClient;
  let anon: SupabaseClient;
  let mitra: SupabaseClient;
  let admin: SupabaseClient;
  const tanggal = tanggalUji();
  let onosant: { id: string; court: string; jamTutup: number };
  let unity: { id: string; court: string };
  let raketId: string;

  async function bersihkan() {
    const { data: pemesan } = await service
      .from('customers')
      .select('id')
      .like('no_wa', `${PREFIX_WA}%`);
    const ids = (pemesan ?? []).map((c) => c.id);
    if (ids.length === 0) return;
    const { data: bookings } = await service.from('bookings').select('kode').in('customer_id', ids);
    const kode = (bookings ?? []).map((b) => b.kode);
    for (const k of kode) {
      await service.from('analytics_events').delete().eq('properti->>kode', k);
    }
    await service.from('bookings').delete().in('customer_id', ids);
    await service.from('customers').delete().in('id', ids);
  }

  function booking(
    jamMulai: number,
    durasi: number,
    wa: string,
    extra: Record<string, unknown> = {},
    venue = onosant,
  ) {
    return service.rpc('create_booking', {
      p_venue: venue.id,
      p_court: venue.court,
      p_tanggal: tanggal,
      p_jam_mulai: jamMulai,
      p_durasi: durasi,
      p_nama: 'Pemesan Uji',
      p_no_wa: wa,
      ...extra,
    });
  }

  beforeAll(async () => {
    service = createClient(url, secretKey, opsi);
    anon = createClient(url, publishableKey, opsi);
    mitra = await masuk('MITRA_ONOSANT');
    admin = await masuk('ADMIN');
    await bersihkan();

    const { data: venues, error } = await service
      .from('venues')
      .select('id, slug, jam_tutup, courts(id, urutan), addons(id, nama)')
      .in('slug', ['onosant-tennis-court', 'unity-sports-center']);
    if (error) throw error;
    const o = venues.find((v) => v.slug === 'onosant-tennis-court')!;
    const u = venues.find((v) => v.slug === 'unity-sports-center')!;
    onosant = {
      id: o.id,
      court: o.courts.find((c) => c.urutan === 1)!.id,
      jamTutup: o.jam_tutup!,
    };
    unity = { id: u.id, court: u.courts.find((c) => c.urutan === 1)!.id };
    raketId = o.addons.find((a) => a.nama.startsWith('Sewa Raket'))!.id;
  });

  afterAll(async () => {
    if (!service) return;
    await bersihkan();
    await mitra?.auth.signOut();
    await admin?.auth.signOut();
  });

  it('dua booking bersamaan di jam yang sama: hanya satu yang berhasil', async () => {
    const [a, b] = await Promise.all([
      booking(8, 1, `${PREFIX_WA}0001`),
      booking(8, 1, `${PREFIX_WA}0002`),
    ]);
    const hasil = [a, b];
    expect(hasil.filter((r) => !r.error)).toHaveLength(1);
    const gagal = hasil.find((r) => r.error)!;
    expect(gagal.error!.message).toBe('JAM_SUDAH_DIAMBIL');
    expect(gagal.error!.hint).toContain('08.00');
  });

  it('durasi yang melewati jam tutup ditolak', async () => {
    const { error } = await booking(onosant.jamTutup - 2, 3, `${PREFIX_WA}0003`);
    expect(error?.message).toBe('JAM_DI_LUAR_JAM_BUKA');
  });

  it('maksimal 2 booking belum lunas per nomor WA', async () => {
    // Nomor yang sama dalam tiga format berbeda: 62…, +62…, dan 0…
    const pertama = await booking(10, 1, `${PREFIX_WA}1004`);
    const kedua = await booking(11, 1, `+${PREFIX_WA}1004`);
    expect(pertama.error).toBeNull();
    expect(kedua.error).toBeNull();
    const ketiga = await booking(12, 1, `0${PREFIX_WA.slice(2)}1004`);
    expect(ketiga.error?.message).toBe('BATAS_BOOKING');
  });

  it('expire_bookings mengubah booking lewat batas menjadi hangus dan melepas jamnya', async () => {
    const { data, error } = await booking(13, 1, `${PREFIX_WA}0005`);
    expect(error).toBeNull();
    const kode = data![0]!.kode;
    await service
      .from('bookings')
      .update({ ditahan_sampai: new Date(Date.now() - 60_000).toISOString() })
      .eq('kode', kode);

    const { error: expireError } = await service.rpc('expire_bookings');
    expect(expireError).toBeNull();

    const { data: b } = await service
      .from('bookings')
      .select('id, status')
      .eq('kode', kode)
      .single();
    expect(b!.status).toBe('hangus');
    const { count } = await service
      .from('booking_slots')
      .select('*', { count: 'exact', head: true })
      .eq('booking_id', b!.id);
    expect(count).toBe(0);

    // Jam 13 bisa dipesan lagi.
    const ulang = await booking(13, 1, `${PREFIX_WA}0006`);
    expect(ulang.error).toBeNull();
  });

  it('mitra OnoSant tidak bisa mengonfirmasi booking venue lain, tetapi bisa untuk venuenya', async () => {
    const unityBooking = await booking(14, 1, `${PREFIX_WA}0007`, {}, { ...unity, jamTutup: 23 });
    expect(unityBooking.error).toBeNull();
    const ditolak = await mitra.rpc('confirm_booking', { p_kode: unityBooking.data![0]!.kode });
    expect(ditolak.error?.message).toBe('BOOKING_TIDAK_DITEMUKAN');

    const milikSendiri = await booking(14, 1, `${PREFIX_WA}0008`);
    expect(milikSendiri.error).toBeNull();
    const ok = await mitra.rpc('confirm_booking', { p_kode: milikSendiri.data![0]!.kode });
    expect(ok.error).toBeNull();
  });

  it('alur lengkap: ajukan → buka WA → konfirmasi → lunas, dengan total dari server', async () => {
    const wa = `${PREFIX_WA}0009`;
    const { data, error } = await booking(15, 2, wa, {
      p_email: 'uji@contoh.test',
      p_addons: [{ addon_id: raketId, qty: 2 }],
    });
    expect(error).toBeNull();
    const { kode, akses_token: token, total } = data![0]!;
    expect(kode).toMatch(/^LPT-[A-Z0-9]{5}$/);

    const { data: slots } = await service
      .from('booking_slots')
      .select('jam, harga')
      .eq('tanggal', tanggal)
      .eq('court_id', onosant.court)
      .in('jam', [15, 16]);
    const sewa = (slots ?? []).reduce((n, s) => n + s.harga, 0);
    const { data: raket } = await service.from('addons').select('harga').eq('id', raketId).single();
    expect(total).toBe(sewa + raket!.harga * 2);

    // Lewat token dan lewat nomor WA (format lain), nomor tidak tampil utuh.
    const viaToken = await service.rpc('get_booking_public', {
      p_kode: kode,
      p_token_or_wa: token,
    });
    expect(viaToken.data).toMatchObject({
      kode,
      status: 'menunggu_konfirmasi',
      jam_mulai: 15,
      durasi_jam: 2,
    });
    expect(JSON.stringify(viaToken.data)).not.toContain(wa);
    const viaWa = await service.rpc('get_booking_public', {
      p_kode: kode.toLowerCase(),
      p_token_or_wa: `0${wa.slice(2)}`,
    });
    expect(viaWa.data).toMatchObject({ kode });
    const salah = await service.rpc('get_booking_public', { p_kode: kode, p_token_or_wa: 'salah' });
    expect(salah.data).toBeNull();

    await service.rpc('mark_wa_opened', { p_kode: kode, p_token: token });
    const { data: dibuka } = await service
      .from('bookings')
      .select('wa_dibuka_pada')
      .eq('kode', kode)
      .single();
    expect(dibuka!.wa_dibuka_pada).not.toBeNull();

    expect((await admin.rpc('confirm_booking', { p_kode: kode })).error).toBeNull();
    const bayar = await admin.rpc('mark_paid', {
      p_kode: kode,
      p_metode: 'transfer',
      p_jumlah: total,
      p_referensi: 'Uji transfer',
    });
    expect(bayar.error).toBeNull();

    const lunas = await service.rpc('get_booking_public', { p_kode: kode, p_token_or_wa: token });
    expect(lunas.data).toMatchObject({ status: 'lunas' });
    const { data: tersedia } = await anon
      .from('slot_availability')
      .select('jam, status')
      .eq('court_id', onosant.court)
      .eq('tanggal', tanggal)
      .in('jam', [15, 16]);
    expect(tersedia).toHaveLength(2);
    expect(tersedia!.every((s) => s.status === 'terisi')).toBe(true);

    const batal = await service.rpc('cancel_booking', { p_kode: kode, p_no_wa: wa });
    expect(batal.error?.message).toBe('BATAL_LEWAT_ADMIN');
  });

  it('konfirmasi bayar tunai: jam ditahan sampai 30 menit setelah jam main, lalu lunas tunai', async () => {
    const wa = `${PREFIX_WA}0012`;
    const { data, error } = await booking(19, 1, wa);
    expect(error).toBeNull();
    const { kode, akses_token: token, total } = data![0]!;

    const { data: batas, error: errTunai } = await mitra.rpc('confirm_booking_tunai', {
      p_kode: kode,
    });
    expect(errTunai).toBeNull();
    // Jam main 19.00 WIB = 12.00 UTC; ditahan sampai 30 menit sesudahnya.
    expect(new Date(String(batas)).toISOString()).toBe(`${tanggal}T12:30:00.000Z`);

    const publik = await service.rpc('get_booking_public', { p_kode: kode, p_token_or_wa: token });
    expect(publik.data).toMatchObject({ status: 'menunggu_bayar', bayar_di_tempat: true });

    // Tidak bisa dikonfirmasi dua kali.
    const ulang = await mitra.rpc('confirm_booking_tunai', { p_kode: kode });
    expect(ulang.error?.message).toBe('STATUS_TIDAK_SESUAI');

    const bayar = await mitra.rpc('mark_paid', {
      p_kode: kode,
      p_metode: 'tunai',
      p_jumlah: total,
    });
    expect(bayar.error).toBeNull();
    const lunas = await service.rpc('get_booking_public', { p_kode: kode, p_token_or_wa: token });
    expect(lunas.data).toMatchObject({ status: 'lunas' });
  });

  it('pemain membatalkan booking yang belum lunas dan jamnya kembali kosong', async () => {
    const wa = `${PREFIX_WA}0010`;
    const { data } = await booking(18, 1, wa);
    const kode = data![0]!.kode;
    expect((await service.rpc('cancel_booking', { p_kode: kode, p_no_wa: wa })).error).toBeNull();
    const { data: b } = await service.from('bookings').select('status').eq('kode', kode).single();
    expect(b!.status).toBe('batal');
    expect((await booking(18, 1, `${PREFIX_WA}0011`)).error).toBeNull();
  });

  it('anon dan pengguna login tidak bisa membaca bookings/settings atau memanggil create_booking langsung', async () => {
    for (const table of ['bookings', 'settings', 'customers', 'payments']) {
      const { error } = await anon.from(table).select('*').limit(1);
      expect(error?.message, table).toMatch(/permission denied/);
    }
    const { data: settingsMitra } = await mitra.from('settings').select('kunci');
    expect(settingsMitra).toEqual([]);

    const params = {
      p_venue: onosant.id,
      p_court: onosant.court,
      p_tanggal: tanggal,
      p_jam_mulai: 20,
      p_durasi: 1,
      p_nama: 'Lewat API',
      p_no_wa: `${PREFIX_WA}0012`,
    };
    expect((await anon.rpc('create_booking', params)).error?.message).toMatch(/permission denied/);
    expect((await mitra.rpc('create_booking', params)).error?.message).toMatch(/permission denied/);
    expect((await anon.rpc('confirm_booking', { p_kode: 'LPT-AAAAA' })).error?.message).toMatch(
      /permission denied/,
    );
  });
});
