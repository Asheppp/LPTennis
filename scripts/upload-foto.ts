/**
 * Mengunggah foto venue dari `public/venues/{slug}/` ke bucket Supabase Storage `venue-photos`
 * (Tahap 2), lalu memperbarui `venue_photos.storage_path` menjadi path di bucket. Kredit foto
 * (`kredit_nama`, `kredit_url`) tidak berubah karena tetap di baris yang sama.
 *
 * Idempoten: file yang sudah ada ditimpa dengan isi yang sama; baris yang sudah menunjuk ke
 * bucket tetap dicek file-nya. Jalankan: `npm run db:foto`.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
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

const BUCKET = 'venue-photos';
const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};

const db = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: fetchDenganUlang() },
});

async function main() {
  const { data: photos, error } = await db
    .from('venue_photos')
    .select('id, storage_path, venues ( slug )');
  if (error) throw new Error(`venue_photos: ${error.message}`);

  let diunggah = 0;
  for (const photo of photos) {
    const slug = (photo.venues as unknown as { slug: string } | null)?.slug;
    if (!slug) throw new Error(`Foto ${photo.id} tidak punya venue.`);

    // Path lama '/venues/{slug}/1.jpg' atau path bucket '{slug}/1.jpg'.
    const bucketPath = photo.storage_path.replace(/^\/venues\//, '');
    const localFile = path.join(process.cwd(), 'public', 'venues', bucketPath);
    if (!existsSync(localFile)) {
      throw new Error(`File lokal tidak ditemukan: public/venues/${bucketPath}`);
    }
    const contentType = MIME[path.extname(localFile).toLowerCase()];
    if (!contentType) throw new Error(`Format foto tidak didukung: ${bucketPath}`);

    const { error: uploadError } = await db.storage
      .from(BUCKET)
      .upload(bucketPath, readFileSync(localFile), {
        contentType,
        upsert: true,
        cacheControl: '31536000',
      });
    if (uploadError) throw new Error(`Unggah ${bucketPath}: ${uploadError.message}`);

    if (photo.storage_path !== bucketPath) {
      const { error: updateError } = await db
        .from('venue_photos')
        .update({ storage_path: bucketPath })
        .eq('id', photo.id);
      if (updateError) throw new Error(`Perbarui ${bucketPath}: ${updateError.message}`);
    }
    diunggah++;
    console.log(`✓ ${bucketPath}`);
  }
  console.log(`Selesai: ${diunggah} foto di bucket ${BUCKET}.`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
