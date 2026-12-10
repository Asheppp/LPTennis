/**
 * Membuat `supabase/seed.sql` dari data prototipe (lewat `scripts/seed-rows.ts`).
 * Jalankan: `npm run db:seed:generate`. Seed idempoten (`on conflict do nothing`).
 * Akun admin/mitra dibuat terpisah oleh `npm run db:seed:akun` (kata sandi dari `.env.local`).
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { DEMO_CONTACT } from '@/data/venues';
import { buildSeedRows } from './seed-rows';

type SqlValue = string | number | boolean | null | string[];
type Row = Record<string, SqlValue>;

function lit(value: SqlValue): string {
  if (value === null) return 'null';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error(`Angka tidak valid: ${value}`);
    return String(value);
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (Array.isArray(value)) {
    return value.length === 0 ? `'{}'::text[]` : `array[${value.map((v) => lit(v)).join(', ')}]`;
  }
  return `'${value.replace(/'/g, "''")}'`;
}

function values(rows: Row[], columns: string[]): string {
  return rows.map((r) => `  (${columns.map((c) => lit(r[c] ?? null)).join(', ')})`).join(',\n');
}

/** Insert langsung (tabel tanpa relasi slug). */
function insertPlain(table: string, rows: Row[], columns: string[], conflict: string): string {
  return `insert into public.${table} (${columns.join(', ')}) values
${values(rows, columns)}
on conflict ${conflict} do nothing;
`;
}

/** Insert tabel anak venue: kolom `slug` dijoin ke venues. */
function insertViaSlug(table: string, rows: Row[], columns: string[], conflict: string): string {
  if (rows.length === 0) return '';
  return `insert into public.${table} (venue_id, ${columns.join(', ')})
select v.id, ${columns.map((c) => `x.${c}`).join(', ')}
from (values
${values(rows, ['slug', ...columns])}
) as x(slug, ${columns.join(', ')})
join public.venues v on v.slug = x.slug
on conflict ${conflict} do nothing;
`;
}

const rows = buildSeedRows();
const priceColumns = ['hari', 'jam_mulai', 'jam_selesai', 'harga_per_jam', 'prime_time'];

const sql = [
  `-- Dibuat oleh scripts/generate-seed.ts — JANGAN diedit manual.
-- Data venue prototipe (riset Google Maps 4 Des 2026 + data contoh deterministik).
-- Semua venue bertanda data_contoh = true. Kontak hanya contoh (${DEMO_CONTACT}) dan belum
-- terverifikasi, jadi tidak tampil ke publik.

begin;
`,
  insertPlain('facilities', rows.facilities, ['slug', 'nama'], '(slug)'),
  insertPlain('venues', rows.venues as unknown as Row[], Object.keys(rows.venues[0]!), '(slug)'),
  insertViaSlug(
    'venue_contacts',
    rows.contacts,
    ['kontak_resmi', 'kontak_terverifikasi'],
    '(venue_id)',
  ),
  insertViaSlug(
    'venue_facilities',
    rows.venueFacilities,
    ['facility_slug'],
    '(venue_id, facility_slug)',
  ),
  insertViaSlug(
    'venue_photos',
    rows.photos,
    ['storage_path', 'alt', 'kategori', 'urutan', 'kredit_nama', 'kredit_url'],
    '(venue_id, urutan)',
  ),
  insertViaSlug(
    'courts',
    rows.courts,
    ['urutan', 'nama', 'permukaan', 'indoor', 'lampu', 'aktif'],
    '(venue_id, urutan)',
  ),
  `insert into public.price_rules (court_id, ${priceColumns.join(', ')})
select c.id, ${priceColumns.map((c) => `x.${c}`).join(', ')}
from (values
${values(rows.priceRules, ['slug', 'urutan', ...priceColumns])}
) as x(slug, urutan, ${priceColumns.join(', ')})
join public.venues v on v.slug = x.slug
join public.courts c on c.venue_id = v.id and c.urutan = x.urutan
on conflict (court_id, hari, jam_mulai) do nothing;
`,
  insertViaSlug('addons', rows.addons, ['nama', 'harga', 'satuan', 'aktif'], '(venue_id, nama)'),
  'commit;\n',
].filter(Boolean);

writeFileSync(path.resolve(process.cwd(), 'supabase/seed.sql'), sql.join('\n'), 'utf8');
console.log(
  `seed.sql: ${rows.venues.length} venue, ${rows.courts.length} lapangan, ` +
    `${rows.priceRules.length} aturan harga, ${rows.addons.length} add-on, ` +
    `${rows.photos.length} foto, ${rows.facilities.length} fasilitas.`,
);
