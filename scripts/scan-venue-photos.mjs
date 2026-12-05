// Memindai public/venues/{slug}/ dan menulis daftar foto ke src/data/venue-photos.json.
// Dijalankan otomatis sebelum `npm run dev` dan `npm run build` (predev / prebuild),
// sehingga foto yang ditaruh di folder itu langsung dipakai tanpa mengubah kode.
import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const venuesDir = path.join(root, 'public', 'venues');
const outFile = path.join(root, 'src', 'data', 'venue-photos.json');
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

/** @type {Record<string, string[]>} */
const manifest = {};

if (existsSync(venuesDir)) {
  for (const slug of readdirSync(venuesDir).sort()) {
    const dir = path.join(venuesDir, slug);
    if (!statSync(dir).isDirectory()) continue;
    const files = readdirSync(dir)
      .filter((file) => IMAGE_EXT.has(path.extname(file).toLowerCase()))
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (files.length > 0) {
      manifest[slug] = files.map((file) => `/venues/${slug}/${file}`);
    }
  }
}

writeFileSync(outFile, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`[venue-photos] ${Object.keys(manifest).length} venue punya foto di public/venues/`);
