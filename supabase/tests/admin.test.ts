/**
 * Tes RPC panel admin (PROMPT-SUPABASE Tahap 6) terhadap proyek Supabase: cek peran,
 * ringkasan konsisten dengan booking, penyamaran + log data pribadi, hapus data pemesan,
 * refund, pembatalan, venue unggulan, dan pengajuan venue. Data uji memakai nomor WA
 * berawalan PREFIX_WA dan nama venue berawalan "Uji Admin", dihapus di akhir.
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
const configured = Boolean(url && publishableKey && secretKey && process.env.SEED_ADMIN_EMAIL);

const opsi = {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchDenganUlang() },
};
const PREFIX_WA = '62899200';
const NAMA_VENUE_UJI = `Uji Admin ${Date.now().toString(36)}`;

function hariIniWib(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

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
  if (error) throw error;
  return client;
}

interface Angka {
  booking_lunas: number;
  pendapatan: number;
  pemesan_unik: number;
}

describe.skipIf(!configured)('Panel admin', () => {
  let service: SupabaseClient;
  let anon: SupabaseClient;
  let mitra: SupabaseClient;
  let admin: SupabaseClient;
  let venue: { id: string; court: string };
  const tanggal = tanggalUji();
  // Pemesan yang datanya dihapus tidak bisa dicari lagi lewat nama/WA, jadi ID-nya dicatat.
  const idPemesanUji = new Set<string>();

  async function bersihkan() {
    const { data: pemesan } = await service
      .from('customers')
      .select('id')
      .or(`no_wa.like.${PREFIX_WA}%,nama.eq.Pemesan Admin Uji`);
    const ids = [...new Set([...(pemesan ?? []).map((c) => c.id as string), ...idPemesanUji])];
    if (ids.length) {
      const { data: bookings } = await service.from('bookings').select('kode').in('customer_id', ids);
      for (const b of bookings ?? []) {
        await service.from('analytics_events').delete().eq('properti->>kode', b.kode);
      }
      await service.from('bookings').delete().in('customer_id', ids);
      await service.from('customers').delete().in('id', ids);
    }
    const { data: pengajuan } = await service
      .from('venue_applications')
      .select('id, venue_id')
      .like('nama_venue', 'Uji Admin %');
    for (const p of pengajuan ?? []) {
      await service.from('venue_applications').delete().eq('id', p.id);
      if (p.venue_id) await service.from('venues').delete().eq('id', p.venue_id);
    }
  }

  async function bookingLunas(wa: string, jam: number): Promise<{ kode: string; total: number }> {
    const { data, error } = await service.rpc('create_booking', {
      p_venue: venue.id,
      p_court: venue.court,
      p_tanggal: tanggal,
      p_jam_mulai: jam,
      p_durasi: 1,
      p_nama: 'Pemesan Admin Uji',
      p_no_wa: wa,
    });
    if (error) throw error;
    const b = (data as Array<{ kode: string; total: number }>)[0]!;
    expect((await admin.rpc('confirm_booking', { p_kode: b.kode })).error).toBeNull();
    const bayar = await admin.rpc('mark_paid', {
      p_kode: b.kode,
      p_metode: 'transfer',
      p_jumlah: b.total,
      p_referensi: 'Uji admin',
    });
    expect(bayar.error).toBeNull();
    return b;
  }

  beforeAll(async () => {
    service = createClient(url, secretKey, opsi);
    anon = createClient(url, publishableKey, opsi);
    mitra = await masuk('MITRA_ONOSANT');
    admin = await masuk('ADMIN');
    await bersihkan();
    const { data, error } = await service
      .from('venues')
      .select('id, courts(id, urutan)')
      .eq('slug', 'onosant-tennis-court')
      .single();
    if (error) throw error;
    venue = { id: data.id, court: data.courts.find((c) => c.urutan === 1)!.id };
  });

  afterAll(async () => {
    if (service) await bersihkan();
  });

  it('menolak anon dan mitra di semua RPC admin', async () => {
    const hari = hariIniWib();
    const args = { p_dari: hari, p_sampai: hari };
    for (const klien of [anon, mitra]) {
      const ringkasan = await klien.rpc('admin_summary', args);
      expect(ringkasan.data).toBeNull();
      expect(ringkasan.error).not.toBeNull();
      expect((await klien.rpc('admin_customers', {})).error).not.toBeNull();
      expect((await klien.rpc('admin_perhatian')).error).not.toBeNull();
      expect((await klien.rpc('admin_log', {})).error).not.toBeNull();
    }
    const mitraRingkasan = await mitra.rpc('admin_summary', args);
    expect(mitraRingkasan.error?.message).toBe('TIDAK_BERHAK');
  });

  it('ringkasan ikut berubah setelah booking lunas, dengan periode pembanding', async () => {
    const hari = hariIniWib();
    const ambil = async () => {
      const { data, error } = await admin.rpc('admin_summary', { p_dari: hari, p_sampai: hari });
      expect(error).toBeNull();
      return data as {
        periode: { dari: string; sampai: string };
        periode_sebelumnya: { dari: string; sampai: string };
        saat_ini: Angka;
      };
    };
    const sebelum = await ambil();
    expect(sebelum.periode).toEqual({ dari: hari, sampai: hari });
    expect(sebelum.periode_sebelumnya.sampai < hari).toBe(true);

    const b = await bookingLunas(`${PREFIX_WA}0001`, 7);
    const sesudah = await ambil();
    expect(sesudah.saat_ini.booking_lunas - sebelum.saat_ini.booking_lunas).toBe(1);
    expect(sesudah.saat_ini.pendapatan - sebelum.saat_ini.pendapatan).toBe(b.total);

    // Rincian booking ikut terbaca di daftar dan detail.
    const daftar = await admin.rpc('admin_bookings', { p_cari: b.kode });
    expect(daftar.error).toBeNull();
    expect((daftar.data as { total: number }).total).toBe(1);
    const detail = await admin.rpc('admin_booking_detail', { p_kode: b.kode });
    expect(detail.error).toBeNull();
    expect((detail.data as { pembayaran: unknown[] }).pembayaran).toHaveLength(1);
  });

  it('WA disamarkan di daftar; lihat lengkap dan hapus data tercatat di log', async () => {
    const wa = `${PREFIX_WA}0002`;
    await bookingLunas(wa, 8);
    const { data: c } = await service.from('customers').select('id').eq('no_wa', wa).single();
    const id = c!.id as string;
    idPemesanUji.add(id);

    const daftar = await admin.rpc('admin_customers', { p_cari: '0002' });
    expect(daftar.error).toBeNull();
    const baris = (daftar.data as { baris: Array<{ id: string; wa_samaran: string }> }).baris.find(
      (x) => x.id === id,
    );
    expect(baris).toBeDefined();
    expect(baris!.wa_samaran).not.toContain(wa.slice(2, 10));

    expect((await mitra.rpc('admin_lihat_kontak', { p_id: id })).error).not.toBeNull();
    const kontak = await admin.rpc('admin_lihat_kontak', { p_id: id });
    expect(kontak.error).toBeNull();
    expect((kontak.data as { no_wa: string }).no_wa).toBe(wa);

    const { data: log } = await service
      .from('admin_audit_log')
      .select('aksi')
      .eq('objek', 'customers')
      .eq('objek_id', id)
      .eq('aksi', 'lihat_data_pribadi');
    expect(log?.length).toBeGreaterThanOrEqual(1);

    expect((await admin.rpc('admin_hapus_data_pemesan', { p_id: id, p_alasan: '' })).error?.message).toBe(
      'ALASAN_WAJIB',
    );
    const hapus = await admin.rpc('admin_hapus_data_pemesan', { p_id: id, p_alasan: 'Permintaan pemesan (uji)' });
    expect(hapus.error).toBeNull();
    const { data: sesudah } = await service
      .from('customers')
      .select('nama, no_wa, email, dihapus_pada')
      .eq('id', id)
      .single();
    expect(sesudah).toMatchObject({ nama: null, no_wa: null, email: null });
    expect(sesudah!.dihapus_pada).not.toBeNull();
    // Booking tetap ada untuk laporan keuangan.
    const { count } = await service
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('customer_id', id);
    expect(count).toBe(1);
    // Log tidak menyimpan nilai pribadi.
    const { data: logHapus } = await service
      .from('admin_audit_log')
      .select('data_sebelum, data_sesudah')
      .eq('objek', 'customers')
      .eq('objek_id', id);
    expect(JSON.stringify(logHapus)).not.toContain(wa);
  });

  it('refund dibatasi jumlah yang dibayar; pembatalan butuh alasan', async () => {
    const b = await bookingLunas(`${PREFIX_WA}0003`, 9);
    const lebih = await admin.rpc('admin_buat_refund', {
      p_kode: b.kode,
      p_jumlah: b.total + 1,
      p_alasan: 'Uji',
    });
    expect(lebih.error?.message).toBe('JUMLAH_TIDAK_VALID');
    expect(
      (await mitra.rpc('admin_buat_refund', { p_kode: b.kode, p_jumlah: 1, p_alasan: 'Uji' })).error,
    ).not.toBeNull();

    expect((await admin.rpc('admin_cancel_booking', { p_kode: b.kode, p_alasan: '' })).error?.message).toBe(
      'ALASAN_WAJIB',
    );
    expect(
      (await admin.rpc('admin_cancel_booking', { p_kode: b.kode, p_alasan: 'Lapangan diperbaiki (uji)' })).error,
    ).toBeNull();
    const refund = await admin.rpc('admin_buat_refund', {
      p_kode: b.kode,
      p_jumlah: b.total,
      p_alasan: 'Batal oleh admin (uji)',
    });
    expect(refund.error).toBeNull();
    const { data: r } = await service
      .from('refunds')
      .select('id, status')
      .eq('alasan', 'Batal oleh admin (uji)')
      .single();
    expect(r!.status).toBe('menunggu');
    expect((await admin.rpc('admin_ubah_refund', { p_id: r!.id, p_status: 'selesai' })).error).toBeNull();
    expect(
      (await admin.rpc('admin_ubah_refund', { p_id: r!.id, p_status: 'ditolak' })).error?.message,
    ).toBe('STATUS_TIDAK_SESUAI');
  });

  it('venue unggulan harus 4–6 venue layak', async () => {
    const { data } = await admin.rpc('admin_venues');
    const venues = data as Array<{ id: string; unggulan: boolean; urutan_unggulan: number | null }>;
    const sekarang = venues
      .filter((v) => v.unggulan)
      .sort((a, b) => a.urutan_unggulan! - b.urutan_unggulan!)
      .map((v) => v.id);
    expect((await admin.rpc('admin_set_unggulan', { p_ids: sekarang.slice(0, 3) })).error?.message).toBe(
      'JUMLAH_UNGGULAN',
    );
    expect((await mitra.rpc('admin_set_unggulan', { p_ids: sekarang })).error).not.toBeNull();
    // Menyimpan urutan yang sama tetap berhasil (tanpa mengubah beranda).
    if (sekarang.length >= 4) {
      expect((await admin.rpc('admin_set_unggulan', { p_ids: sekarang })).error).toBeNull();
    }
  });

  it('menyetujui pengajuan membuat venue draf; menolak butuh alasan', async () => {
    const { data: masukan, error } = await service
      .from('venue_applications')
      .insert([
        {
          nama_pemilik: 'Pemilik Uji',
          no_wa: '6289920000099',
          email: 'pemilik-uji@example.com',
          nama_venue: NAMA_VENUE_UJI,
          kecamatan: 'Tembalang',
          alamat: 'Jl. Uji No. 1',
          jumlah_lapangan: 2,
        },
        {
          nama_pemilik: 'Pemilik Uji 2',
          no_wa: '6289920000098',
          email: 'pemilik-uji2@example.com',
          nama_venue: `${NAMA_VENUE_UJI} B`,
          kecamatan: 'Tembalang',
          alamat: 'Jl. Uji No. 2',
        },
      ])
      .select('id');
    if (error) throw error;
    const [a, b] = masukan!.map((x) => x.id as string);

    const setuju = await admin.rpc('admin_setujui_pengajuan', { p_id: a });
    expect(setuju.error).toBeNull();
    const hasil = setuju.data as { venue_id: string; slug: string; email: string };
    expect(hasil.email).toBe('pemilik-uji@example.com');
    const { data: v } = await service
      .from('venues')
      .select('status, terverifikasi, bisa_booking, courts(id)')
      .eq('id', hasil.venue_id)
      .single();
    expect(v).toMatchObject({ status: 'draf', terverifikasi: false, bisa_booking: false });
    expect(v!.courts).toHaveLength(2);
    expect((await admin.rpc('admin_setujui_pengajuan', { p_id: a })).error?.message).toBe('STATUS_TIDAK_SESUAI');

    expect((await admin.rpc('admin_tolak_pengajuan', { p_id: b, p_alasan: ' ' })).error?.message).toBe(
      'ALASAN_WAJIB',
    );
    expect((await admin.rpc('admin_tolak_pengajuan', { p_id: b, p_alasan: 'Di luar Semarang' })).error).toBeNull();

    // Draf tidak muncul di katalog publik.
    const { data: publik } = await anon.from('venues').select('id').eq('id', hasil.venue_id);
    expect(publik).toHaveLength(0);
  });

  it('pencairan dihitung di database dan statusnya berurutan', async () => {
    const b = await bookingLunas(`${PREFIX_WA}0004`, 11);
    // Geser waktu bayar ke kemarin supaya periodenya sudah berakhir.
    const kemarin = new Date(Date.now() + 7 * 3600_000);
    kemarin.setUTCDate(kemarin.getUTCDate() - 1);
    const hari = kemarin.toISOString().slice(0, 10);
    const { data: bk } = await service.from('bookings').select('id').eq('kode', b.kode).single();
    await service
      .from('payments')
      .update({ dibayar_pada: `${hari}T05:00:00Z` })
      .eq('booking_id', bk!.id);

    expect((await mitra.rpc('admin_pencairan', { p_dari: hari, p_sampai: hari })).error).not.toBeNull();
    const rekap = await admin.rpc('admin_pencairan', { p_dari: hari, p_sampai: hari });
    expect(rekap.error).toBeNull();
    const baris = (
      rekap.data as Array<{
        venue_id: string;
        diterima: number;
        refund: number;
        komisi: number;
        dicairkan: number;
        komisi_persen: number;
        skema_biaya: string;
      }>
    ).find((x) => x.venue_id === venue.id)!;
    expect(baris.diterima).toBeGreaterThanOrEqual(b.total);
    const komisi = baris.skema_biaya === 'komisi' ? Math.round((baris.diterima * baris.komisi_persen) / 100) : 0;
    expect(baris.komisi).toBe(komisi);
    expect(baris.dicairkan).toBe(Math.max(0, baris.diterima - baris.refund - komisi));

    const hariIni = hariIniWib();
    expect(
      (await admin.rpc('admin_buat_pencairan', { p_venue: venue.id, p_dari: hariIni, p_sampai: hariIni })).error
        ?.message,
    ).toBe('PERIODE_BELUM_SELESAI');
    const buat = await admin.rpc('admin_buat_pencairan', { p_venue: venue.id, p_dari: hari, p_sampai: hari });
    expect(buat.error).toBeNull();
    const id = buat.data as string;
    try {
      const { data: po } = await service.from('payouts').select('jumlah, status').eq('id', id).single();
      expect(po).toMatchObject({ jumlah: baris.dicairkan, status: 'menunggu' });
      expect((await admin.rpc('admin_ubah_pencairan', { p_id: id, p_status: 'dicairkan' })).error).toBeNull();
      expect((await admin.rpc('admin_ubah_pencairan', { p_id: id, p_status: 'diproses' })).error?.message).toBe(
        'STATUS_TIDAK_SESUAI',
      );
      // Mitra venue itu bisa melihat pencairannya.
      const { data: lihat } = await mitra.from('payouts').select('id').eq('id', id);
      expect(lihat).toHaveLength(1);
    } finally {
      await service.from('payouts').delete().eq('id', id);
    }
  });

  it('pemantau hanya membaca rekap dengan data disamarkan', async () => {
    const email = `pemantau-uji-${Date.now().toString(36)}@example.com`;
    const sandi = `Uji-${Date.now()}-pemantau!`;
    const { data: dibuat, error } = await service.auth.admin.createUser({
      email,
      password: sandi,
      email_confirm: true,
    });
    if (error) throw error;
    const idPemantau = dibuat.user.id;
    try {
      await service.from('profiles').update({ peran: 'pemantau', nama: 'Pemantau Uji' }).eq('id', idPemantau);
      const pemantau = createClient(url, publishableKey, opsi);
      expect((await pemantau.auth.signInWithPassword({ email, password: sandi })).error).toBeNull();

      const hari = hariIniWib();
      expect((await pemantau.rpc('admin_summary', { p_dari: hari, p_sampai: hari })).error).toBeNull();
      const daftar = await pemantau.rpc('admin_customers', {});
      expect(daftar.error).toBeNull();
      expect(JSON.stringify(daftar.data)).not.toMatch(/62\d{9,}/);

      const { data: c } = await service.from('customers').select('id').not('no_wa', 'is', null).limit(1);
      if (c?.length) {
        expect((await pemantau.rpc('admin_lihat_kontak', { p_id: c[0]!.id })).error?.message).toBe('TIDAK_BERHAK');
      }
      // Daftar venue (tanpa data pribadi) boleh dibaca staf; mengubahnya tetap khusus admin.
      expect((await pemantau.rpc('admin_venues')).error).toBeNull();
      expect((await pemantau.rpc('admin_set_unggulan', { p_ids: [] })).error?.message).toBe('TIDAK_BERHAK');
      expect((await pemantau.rpc('admin_log', {})).error?.message).toBe('TIDAK_BERHAK');
      expect(
        (await pemantau.rpc('admin_catat_log', { p_aksi: 'ekspor', p_objek: 'ekspor', p_objek_id: 'uji', p_data: {} }))
          .error,
      ).toBeNull();
      expect(
        (
          await pemantau.rpc('admin_catat_log', {
            p_aksi: 'ekspor_data_pribadi',
            p_objek: 'ekspor',
            p_objek_id: 'uji',
            p_data: {},
          })
        ).error?.message,
      ).toBe('TIDAK_BERHAK');
      const ubah = await pemantau.from('venues').update({ catatan: 'uji' }).eq('id', venue.id).select('id');
      expect(ubah.data ?? []).toHaveLength(0);
      await pemantau.auth.signOut({ scope: 'local' });
    } finally {
      await service.from('admin_audit_log').delete().eq('user_id', idPemantau);
      await service.auth.admin.deleteUser(idPemantau);
    }
  }, 60_000); // membuat akun sementara + banyak RPC ke Supabase hosted

  it('admin tidak bisa menurunkan perannya sendiri', async () => {
    const { data: u } = await admin.auth.getUser();
    const r = await admin.rpc('admin_ubah_akun', { p_id: u.user!.id, p_peran: 'mitra', p_aktif: true });
    expect(r.error?.message).toBe('AKUN_SENDIRI');
  });
});
