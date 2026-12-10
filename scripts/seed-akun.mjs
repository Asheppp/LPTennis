/**
 * Membuat akun awal di Supabase Auth: 1 admin dan 2 mitra (OnoSant, Unity).
 * Email dan kata sandi dibaca dari `.env.local` (lihat `.env.example`), tidak pernah ditulis di
 * kode. Idempoten: akun yang sudah ada diperbarui kata sandinya sesuai `.env.local`, lalu peran
 * dan keanggotaan venue-nya dipastikan benar.
 *
 * Jalankan setelah `npm run db:seed:data` (venue harus sudah ada): `npm run db:seed:akun`.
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

const ACCOUNTS = [
  { env: 'ADMIN', nama: 'Admin LP Tennis', peran: 'admin', venue: null },
  {
    env: 'MITRA_ONOSANT',
    nama: 'Pengelola OnoSant',
    peran: 'mitra',
    venue: 'onosant-tennis-court',
  },
  {
    env: 'MITRA_UNITY',
    nama: 'Pengelola Unity Sports',
    peran: 'mitra',
    venue: 'unity-sports-center',
  },
];

const db = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchDenganUlang() },
});

async function findUserByEmail(email) {
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Daftar user: ${error.message}`);
    const found = data.users.find((u) => u.email?.toLowerCase() === email);
    if (found || data.users.length < 1000) return found ?? null;
  }
}

async function main() {
  for (const account of ACCOUNTS) {
    const email = process.env[`SEED_${account.env}_EMAIL`]?.trim().toLowerCase();
    const password = process.env[`SEED_${account.env}_PASSWORD`];
    if (!email || !password) {
      throw new Error(
        `Isi SEED_${account.env}_EMAIL dan SEED_${account.env}_PASSWORD di .env.local.`,
      );
    }
    if (password.length < 12) {
      throw new Error(`SEED_${account.env}_PASSWORD minimal 12 karakter.`);
    }

    let user = await findUserByEmail(email);
    if (user) {
      const { error } = await db.auth.admin.updateUserById(user.id, { password });
      if (error) throw new Error(`${email}: ${error.message}`);
    } else {
      const { data, error } = await db.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nama: account.nama },
      });
      if (error) throw new Error(`${email}: ${error.message}`);
      user = data.user;
    }

    // Profil dibuat trigger dengan peran 'pemain'; peran sebenarnya diberikan di sini.
    const { error: profileError } = await db
      .from('profiles')
      .upsert({ id: user.id, nama: account.nama, peran: account.peran, aktif: true });
    if (profileError) throw new Error(`profil ${email}: ${profileError.message}`);

    if (account.venue) {
      const { data: venue, error: venueError } = await db
        .from('venues')
        .select('id')
        .eq('slug', account.venue)
        .single();
      if (venueError) throw new Error(`venue ${account.venue}: ${venueError.message}`);
      const { error: memberError } = await db
        .from('venue_members')
        .upsert({ venue_id: venue.id, user_id: user.id, peran: 'pemilik' });
      if (memberError) throw new Error(`anggota ${account.venue}: ${memberError.message}`);
    }

    console.log(
      `✓ ${account.peran.padEnd(6)} ${email}${account.venue ? ` → ${account.venue}` : ''}`,
    );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
