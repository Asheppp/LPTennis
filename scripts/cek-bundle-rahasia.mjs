// Pastikan tidak ada rahasia server di berkas yang dikirim ke browser (PROMPT-SUPABASE Tahap 8).
// Jalankan setelah `npm run build`: npm run cek:bundle
// Nilai rahasia tidak pernah dicetak; hanya nama variabel dan berkas tempat ditemukan.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import nextEnv from '@next/env';

nextEnv.loadEnvConfig(process.cwd(), false, { info: () => {}, error: console.error });

const RAHASIA = [
  'SUPABASE_SECRET_KEY',
  'TURNSTILE_SECRET_KEY',
  'SEED_ADMIN_PASSWORD',
  'SEED_ADMIN_TOTP_SECRET',
  'SEED_MITRA_ONOSANT_PASSWORD',
  'SEED_MITRA_UNITY_PASSWORD',
];
// Pola yang tidak boleh muncul sama sekali di aset browser, apa pun nilainya.
const POLA = [
  { nama: 'awalan sb_secret_', re: /sb_secret_[A-Za-z0-9_-]{8,}/ },
  { nama: 'JWT service_role', re: /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*c2VydmljZV9yb2xl/ },
];

// Aset browser: JS/CSS di .next/static dan HTML yang sudah dirender di .next/server/app.
const AKAR = ['.next/static', '.next/server/app'];
const EKSTENSI_SERVER = new Set(['.html', '.rsc', '.body']);

async function* telusuri(dir) {
  let isi;
  try {
    isi = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of isi) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* telusuri(p);
    else yield p;
  }
}

const nilai = RAHASIA.map((nama) => ({ nama, isi: process.env[nama]?.trim() ?? '' })).filter(
  (r) => r.isi.length >= 8,
);
if (!nilai.some((r) => r.nama === 'SUPABASE_SECRET_KEY')) {
  console.warn('Peringatan: SUPABASE_SECRET_KEY kosong; hanya pola umum yang diperiksa.');
}

let jumlahBerkas = 0;
const temuan = [];
for (const akar of AKAR) {
  for await (const berkas of telusuri(akar)) {
    const ext = path.extname(berkas);
    if (akar.endsWith('app') && !EKSTENSI_SERVER.has(ext)) continue;
    jumlahBerkas++;
    const teks = await readFile(berkas, 'utf8');
    for (const r of nilai) if (teks.includes(r.isi)) temuan.push(`${r.nama} di ${berkas}`);
    for (const p of POLA) if (p.re.test(teks)) temuan.push(`${p.nama} di ${berkas}`);
  }
}

if (jumlahBerkas === 0) {
  console.error('Tidak ada hasil build. Jalankan `npm run build` dulu.');
  process.exit(1);
}
if (temuan.length) {
  console.error(`GAGAL: rahasia ditemukan di aset browser (${temuan.length}):`);
  for (const t of temuan) console.error(`- ${t}`);
  process.exit(1);
}
console.log(`Aman: ${jumlahBerkas} berkas aset browser diperiksa, tidak ada rahasia server.`);
