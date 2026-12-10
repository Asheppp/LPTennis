/**
 * Mengisi database Supabase dengan data venue prototipe lewat API (secret key dari
 * `.env.local`), tanpa perlu Supabase CLI. Isinya sama dengan `supabase/seed.sql` karena
 * keduanya memakai `scripts/seed-rows.ts`. Idempoten: baris yang sudah ada dilewati.
 *
 * Jalankan: `npm run db:seed:data`.
 */
import nextEnv from '@next/env';
import { createClient } from '@supabase/supabase-js';
import { fetchDenganUlang } from './fetch-ulang.mjs';
import { buildSeedRows } from './seed-rows';

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error('Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SECRET_KEY di .env.local dulu.');
  process.exit(1);
}

const db = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchDenganUlang() },
});

async function upsert(table: string, rows: object[], onConflict: string) {
  if (rows.length === 0) return;
  const { error } = await db.from(table).upsert(rows, { onConflict, ignoreDuplicates: true });
  if (error) throw new Error(`${table}: ${error.message}`);
}

async function main() {
  const rows = buildSeedRows();

  await upsert('facilities', rows.facilities, 'slug');
  await upsert('venues', rows.venues, 'slug');

  const { data: venueRows, error: venueError } = await db.from('venues').select('id, slug');
  if (venueError) throw new Error(`venues: ${venueError.message}`);
  const venueId = new Map(venueRows.map((v) => [v.slug as string, v.id as string]));
  const idOf = (slug: string) => {
    const id = venueId.get(slug);
    if (!id) throw new Error(`Venue ${slug} tidak ditemukan setelah seed.`);
    return id;
  };
  const withVenue = <T extends { slug: string }>(list: T[]) =>
    list.map(({ slug, ...rest }) => ({ venue_id: idOf(slug), ...rest }));

  await upsert('venue_contacts', withVenue(rows.contacts), 'venue_id');
  await upsert('venue_facilities', withVenue(rows.venueFacilities), 'venue_id,facility_slug');
  await upsert('venue_photos', withVenue(rows.photos), 'venue_id,urutan');
  await upsert('courts', withVenue(rows.courts), 'venue_id,urutan');
  await upsert('addons', withVenue(rows.addons), 'venue_id,nama');

  const { data: courtRows, error: courtError } = await db
    .from('courts')
    .select('id, venue_id, urutan');
  if (courtError) throw new Error(`courts: ${courtError.message}`);
  const courtId = new Map(courtRows.map((c) => [`${c.venue_id}:${c.urutan}`, c.id as string]));
  await upsert(
    'price_rules',
    rows.priceRules.map(({ slug, urutan, ...rest }) => {
      const id = courtId.get(`${idOf(slug)}:${urutan}`);
      if (!id) throw new Error(`Lapangan ${slug} #${urutan} tidak ditemukan.`);
      return { court_id: id, ...rest };
    }),
    'court_id,hari,jam_mulai',
  );

  const tables = [
    'venues',
    'venue_contacts',
    'facilities',
    'venue_facilities',
    'venue_photos',
    'courts',
    'price_rules',
    'addons',
  ];
  const counts: string[] = [];
  for (const table of tables) {
    const { count, error } = await db.from(table).select('*', { count: 'exact', head: true });
    if (error) throw new Error(`${table}: ${error.message}`);
    counts.push(`${table}=${count}`);
  }
  console.log(`Seed data selesai: ${counts.join(', ')}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
