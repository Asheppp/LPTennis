/**
 * Menyajikan hasil `npm run build` (folder `out/`) secara lokal, tanpa dependensi tambahan.
 * Pemakaian: `npm start` lalu buka http://localhost:3000 (ubah port dengan env PORT).
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const ROOT = resolve('out');
const PORT = Number(process.env.PORT) || 3000;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

if (!existsSync(ROOT)) {
  console.error('Folder out/ belum ada. Jalankan `npm run build` dulu.');
  process.exit(1);
}

function resolveFile(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath.split('?')[0])).replace(/^([/\\])+/, '');
  const base = join(ROOT, clean);
  if (!base.startsWith(ROOT)) return null;
  const candidates = [base, `${base}.html`, join(base, 'index.html')];
  const segment = segmentPrefetchPath(base);
  if (segment) candidates.push(segment);
  return candidates.find((file) => existsSync(file) && statSync(file).isFile()) ?? null;
}

/**
 * Router Next 16 meminta prefetch segmen dengan nama datar, mis. `__next.venue.$d$slug.txt` atau
 * `__next.venue.$d$slug.__PAGE__.txt`, sedangkan export menulisnya bertingkat:
 * `__next.venue/$d$slug.txt` dan `__next.venue/$d$slug/__PAGE__.txt`.
 */
function segmentPrefetchPath(base) {
  const name = base.split(/[/\\]/).pop() ?? '';
  const match = /^__next\.(.+)\.txt$/.exec(name);
  if (!match) return null;
  const parts = match[1].split('.');
  if (parts.length < 2) return null;
  const [first, ...rest] = parts;
  const last = rest.pop();
  return join(base, '..', `__next.${first}`, ...rest, `${last}.txt`);
}

createServer((req, res) => {
  const file = resolveFile(req.url ?? '/');
  const target = file ?? join(ROOT, '404.html');
  res.writeHead(file ? 200 : 404, {
    'Content-Type': TYPES[extname(target)] ?? 'application/octet-stream',
  });
  createReadStream(target).pipe(res);
}).listen(PORT, () => {
  console.log(`LP Tennis (statis) di http://localhost:${PORT}`);
});
