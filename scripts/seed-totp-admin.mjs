/**
 * Mendaftarkan TOTP (verifikasi dua langkah) untuk akun admin seed (Tahap 7), lalu menyimpan
 * rahasianya sebagai `SEED_ADMIN_TOTP_SECRET` di `.env.local` supaya tes dan skrip bisa masuk
 * sebagai admin. Rahasia tidak pernah dicetak ke terminal.
 *
 * Tambahkan rahasia yang sama ke aplikasi authenticator (Google Authenticator, Aegis, dll.)
 * lewat "masukkan kunci penyiapan" untuk masuk ke /admin dari browser.
 *
 * Jalankan: `npm run db:seed:totp`. Pakai `-- --ulang` untuk menghapus faktor lama lalu
 * mendaftar ulang (mis. bila rahasia di .env.local hilang).
 */
import nextEnv from '@next/env';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { fetchDenganUlang } from './fetch-ulang.mjs';
import { kodeTotp } from './totp.mjs';

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const email = process.env.SEED_ADMIN_EMAIL?.trim();
const sandi = process.env.SEED_ADMIN_PASSWORD;
if (!url || !publishable || !secret || !email || !sandi) {
  console.error('Isi URL, kedua kunci Supabase, dan SEED_ADMIN_* di .env.local dulu.');
  process.exit(1);
}

const opsi = {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchDenganUlang() },
};
const ulang = process.argv.includes('--ulang');
const berkasEnv = path.join(process.cwd(), '.env.local');
const KUNCI = 'SEED_ADMIN_TOTP_SECRET';

function simpanRahasia(nilai) {
  const isi = existsSync(berkasEnv) ? readFileSync(berkasEnv, 'utf8') : '';
  const baris = `${KUNCI}=${nilai}`;
  if (new RegExp(`^${KUNCI}=.*$`, 'm').test(isi)) {
    writeFileSync(berkasEnv, isi.replace(new RegExp(`^${KUNCI}=.*$`, 'm'), baris));
  } else {
    appendFileSync(berkasEnv, `${isi.endsWith('\n') || !isi ? '' : '\n'}${baris}\n`);
  }
}

const klien = createClient(url, publishable, opsi);
const { data: masuk, error: errMasuk } = await klien.auth.signInWithPassword({ email, password: sandi });
if (errMasuk) {
  console.error(`Gagal masuk sebagai admin: ${errMasuk.message}`);
  process.exit(1);
}

const { data: daftar, error: errDaftar } = await klien.auth.mfa.listFactors();
if (errDaftar) throw errDaftar;
const terverifikasi = daftar.totp.filter((f) => f.status === 'verified');

if (terverifikasi.length && !ulang) {
  if (process.env[KUNCI]?.trim()) {
    console.log('✓ Admin sudah punya TOTP dan rahasianya ada di .env.local. Tidak ada yang diubah.');
    process.exit(0);
  }
  console.error(
    'Admin sudah punya faktor TOTP, tetapi SEED_ADMIN_TOTP_SECRET tidak ada di .env.local.\n' +
      'Jalankan `npm run db:seed:totp -- --ulang` untuk mendaftar ulang (faktor lama dihapus).',
  );
  process.exit(1);
}

// Hapus faktor lama (terverifikasi bila --ulang, atau sisa pendaftaran yang belum selesai).
const admin = createClient(url, secret, opsi);
for (const f of daftar.all ?? []) {
  if (f.factor_type !== 'totp') continue;
  if (f.status === 'verified' && !ulang) continue;
  const { error } = await admin.auth.admin.mfa.deleteFactor({ userId: masuk.user.id, id: f.id });
  if (error) throw error;
}

const { data: daftarBaru, error: errEnroll } = await klien.auth.mfa.enroll({
  factorType: 'totp',
  friendlyName: `LP Tennis admin ${new Date().toISOString().slice(0, 10)}`,
});
if (errEnroll) {
  console.error(`Pendaftaran TOTP gagal: ${errEnroll.message}`);
  console.error('Pastikan TOTP aktif di Supabase (Authentication → Multi-Factor).');
  process.exit(1);
}
const rahasia = daftarBaru.totp.secret;
const { error: errVerif } = await klien.auth.mfa.challengeAndVerify({
  factorId: daftarBaru.id,
  code: kodeTotp(rahasia),
});
if (errVerif) {
  console.error(`Verifikasi TOTP gagal: ${errVerif.message}`);
  process.exit(1);
}

simpanRahasia(rahasia);
console.log(`✓ TOTP admin terdaftar. Rahasia disimpan sebagai ${KUNCI} di .env.local.`);
console.log('  Tambahkan rahasia itu ke aplikasi authenticator untuk masuk /admin dari browser.');
