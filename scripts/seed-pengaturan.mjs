/**
 * Mengisi pengaturan booking yang tidak boleh ditulis di migrasi/git, saat ini nomor WhatsApp
 * admin (`settings.wa_admin`), dari `SEED_WA_ADMIN` di `.env.local`. Nanti nomor ini diubah dari
 * halaman Pengaturan admin (Tahap 6).
 *
 * Jalankan: `npm run db:seed:pengaturan`.
 */
import nextEnv from '@next/env';
import { createClient } from '@supabase/supabase-js';
import { fetchDenganUlang } from './fetch-ulang.mjs';

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error('Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SECRET_KEY di .env.local dulu.');
  process.exit(1);
}

/** Sama dengan private.normalisasi_wa di database. */
function normalisasiWa(nomor) {
  let v = String(nomor ?? '').replace(/[^0-9]/g, '');
  if (v.startsWith('0')) v = `62${v.slice(1)}`;
  else if (v.startsWith('8')) v = `62${v}`;
  return /^62[0-9]{8,13}$/.test(v) ? v : null;
}

const mentah = process.env.SEED_WA_ADMIN?.trim();
if (!mentah) {
  console.error('Isi SEED_WA_ADMIN di .env.local (nomor WhatsApp admin, mis. 0812xxxxxxxx).');
  process.exit(1);
}
const waAdmin = normalisasiWa(mentah);
if (!waAdmin) {
  console.error('SEED_WA_ADMIN tidak valid. Contoh: 081234567890 atau +62 812 3456 7890.');
  process.exit(1);
}

const db = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchDenganUlang() },
});

const { error } = await db.from('settings').upsert({ kunci: 'wa_admin', nilai: waAdmin });
if (error) {
  console.error(`Gagal menyimpan wa_admin: ${error.message}`);
  process.exit(1);
}
console.log(`✓ wa_admin diisi (${waAdmin.slice(0, 5)}••••${waAdmin.slice(-3)})`);
