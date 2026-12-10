/**
 * Uji kecepatan panel admin (PROMPT-SUPABASE Tahap 6): isi 100.000 event kunjungan uji, segarkan
 * ringkasan harian, lalu ukur RPC rekap admin dengan sesi admin. Target: tiap RPC < 3 detik.
 *
 * Event uji ditandai `sumber = 'uji-beban'` dan dihapus di akhir (kecuali `--simpan`, mis. untuk
 * mengecek halaman /admin di browser; hapus nanti dengan `--bersihkan`).
 *
 * Jalankan: `npm run db:uji-beban` (butuh .env.local: URL, secret key, SEED_ADMIN_*).
 */
import nextEnv from '@next/env';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { fetchDenganUlang } from './fetch-ulang.mjs';

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !secret || !publishable || !process.env.SEED_ADMIN_EMAIL) {
  console.error('Isi URL, publishable key, secret key, dan SEED_ADMIN_* di .env.local dulu.');
  process.exit(1);
}

const PENANDA = 'uji-beban';
const JUMLAH = 100_000;
const PER_KIRIM = 1_000;
const HARI = 30;
const BATAS_MS = 3_000;
const argumen = new Set(process.argv.slice(2));

const opsi = {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchDenganUlang() },
};
const db = createClient(url, secret, opsi);

async function bersihkan() {
  // Hapus bertahap supaya tidak kena batas waktu statement.
  for (;;) {
    const { data, error } = await db.from('analytics_events').select('id').eq('sumber', PENANDA).limit(5_000);
    if (error) throw error;
    if (!data.length) break;
    const { error: e2 } = await db.from('analytics_events').delete().in('id', data.map((d) => d.id));
    if (e2) throw e2;
    process.stdout.write('.');
  }
  await db.from('daily_stats').delete().eq('sumber', PENANDA);
  const { error } = await db.rpc('refresh_daily_stats', { p_hari: HARI + 5 });
  if (error) throw error;
  console.log('\n✓ Event uji dihapus dan ringkasan harian disegarkan.');
}

if (argumen.has('--bersihkan')) {
  await bersihkan();
  process.exit(0);
}

const { data: venues, error: errVenue } = await db.from('venues').select('id').neq('status', 'draf');
if (errVenue) throw errVenue;
const venueIds = venues.map((v) => v.id);

const pilih = (arr) => arr[Math.floor(Math.random() * arr.length)];
const PERANGKAT = ['hp', 'hp', 'hp', 'desktop', 'tablet'];
const KOTA = ['Semarang', 'Semarang', 'Semarang', 'Kendal', 'Ungaran', 'Demak', 'Jakarta'];
const PATH = ['/', '/venue', '/cek-pesanan', '/daftar-venue', '/masuk'];
const pengunjung = Array.from({ length: 15_000 }, () => randomUUID());

/** Satu sesi: beberapa page_view, sebagian lihat venue, sebagian kecil sampai checkout. */
function sesi(waktuDasar) {
  const visitor = pilih(pengunjung);
  const session = randomUUID();
  const perangkat = pilih(PERANGKAT);
  const kota = pilih(KOTA);
  const venue = pilih(venueIds);
  // Semua baris memuat kolom yang sama: insert massal PostgREST mengisi kolom yang tidak ada
  // dengan null, bukan default.
  const dasar = {
    visitor_id: visitor,
    session_id: session,
    perangkat,
    kota,
    sumber: PENANDA,
    path: null,
    venue_id: null,
    properti: {},
  };
  const baris = [];
  let t = waktuDasar;
  const langkah = () => new Date((t += 20_000 + Math.random() * 60_000)).toISOString();
  baris.push({ ...dasar, nama_event: 'page_view', path: '/', terjadi_pada: langkah() });
  if (Math.random() < 0.5) baris.push({ ...dasar, nama_event: 'search', properti: { kecamatan: 'Tembalang' }, terjadi_pada: langkah() });
  if (Math.random() < 0.7) {
    baris.push({ ...dasar, nama_event: 'page_view', path: '/venue', terjadi_pada: langkah() });
    baris.push({ ...dasar, nama_event: 'venue_view', venue_id: venue, path: '/venue', terjadi_pada: langkah() });
    if (Math.random() < 0.3) {
      baris.push({ ...dasar, nama_event: 'slot_select', venue_id: venue, terjadi_pada: langkah() });
      if (Math.random() < 0.4) baris.push({ ...dasar, nama_event: 'checkout_start', venue_id: venue, terjadi_pada: langkah() });
    }
  } else {
    baris.push({ ...dasar, nama_event: 'page_view', path: pilih(PATH), terjadi_pada: langkah() });
  }
  return baris;
}

if (!argumen.has('--ukur-saja')) {
  console.log(`Mengisi ${JUMLAH.toLocaleString('id-ID')} event uji (${HARI} hari terakhir)…`);
  const sekarang = Date.now();
  let terkirim = 0;
  while (terkirim < JUMLAH) {
    const kiriman = [];
    while (kiriman.length < PER_KIRIM) {
      kiriman.push(...sesi(sekarang - Math.random() * HARI * 86_400_000));
    }
    const potong = kiriman.slice(0, Math.min(PER_KIRIM, JUMLAH - terkirim));
    const { error } = await db.from('analytics_events').insert(potong);
    if (error) throw error;
    terkirim += potong.length;
    if (terkirim % 10_000 === 0) process.stdout.write(`${terkirim / 1000}rb `);
  }
  // Perbarui statistik planner; tanpa ini query pertama bisa memakai rencana untuk tabel kecil.
  const { error: errAnalisis } = await db.rpc('analisis_tabel_kunjungan');
  if (errAnalisis) throw errAnalisis;
  console.log('\nMenyegarkan ringkasan harian…');
  const t0 = Date.now();
  const { error } = await db.rpc('refresh_daily_stats', { p_hari: HARI + 5 });
  if (error) throw error;
  console.log(`✓ refresh_daily_stats ${Date.now() - t0} ms`);
}

const admin = createClient(url, publishable, opsi);
const { error: errMasuk } = await admin.auth.signInWithPassword({
  email: process.env.SEED_ADMIN_EMAIL.trim(),
  password: process.env.SEED_ADMIN_PASSWORD.trim(),
});
if (errMasuk) throw errMasuk;

const hariIni = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const mundur = (n) => {
  const d = new Date(`${hariIni}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};
const r30 = { p_dari: mundur(29), p_sampai: hariIni };
const r7 = { p_dari: mundur(6), p_sampai: hariIni };

const ukur = [
  ['admin_summary 7 hari', 'admin_summary', r7],
  ['admin_summary 30 hari', 'admin_summary', r30],
  ['admin_summary 30 hari + filter perangkat', 'admin_summary', { ...r30, p_filter: { perangkat: ['hp'] } }],
  ['admin_trend 30 hari per hari', 'admin_trend', { ...r30, p_satuan: 'hari' }],
  ['admin_visitor_breakdown sumber', 'admin_visitor_breakdown', { ...r30, p_dimensi: 'sumber' }],
  ['admin_visitor_breakdown venue', 'admin_visitor_breakdown', { ...r30, p_dimensi: 'venue' }],
  ['admin_visitor_breakdown kota', 'admin_visitor_breakdown', { ...r30, p_dimensi: 'kota' }],
  ['admin_funnel 30 hari', 'admin_funnel', r30],
  ['admin_heatmap kunjungan', 'admin_heatmap', { ...r30, p_jenis: 'kunjungan' }],
  ['admin_customer_summary', 'admin_customer_summary', { ...r30, p_satuan: 'minggu' }],
];

let lambat = 0;
console.log('\nWaktu RPC (sesi admin, termasuk jaringan):');
for (const [label, nama, args] of ukur) {
  const t0 = Date.now();
  const { error } = await admin.rpc(nama, args);
  const ms = Date.now() - t0;
  if (error) throw new Error(`${nama}: ${error.message} ${error.details ?? ''}`);
  const ok = ms < BATAS_MS;
  if (!ok) lambat += 1;
  console.log(`  ${ok ? '✓' : '✗'} ${label.padEnd(44)} ${String(ms).padStart(5)} ms`);
}

if (!argumen.has('--simpan') && !argumen.has('--ukur-saja')) {
  console.log('\nMembersihkan event uji…');
  await bersihkan();
} else if (argumen.has('--simpan')) {
  console.log('\nEvent uji disimpan. Hapus dengan: npm run db:uji-beban -- --bersihkan');
}

if (lambat) {
  console.error(`\n${lambat} RPC melewati ${BATAS_MS} ms.`);
  process.exit(1);
}
console.log(`\n✓ Semua RPC di bawah ${BATAS_MS} ms.`);
