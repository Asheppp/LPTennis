import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASE_VENUES } from '@/data/venues';
import rawData from '@/data/venues-semarang.json';

describe('foto venue bawaan', () => {
  const photos = BASE_VENUES.flatMap((v) => v.photos);

  it('semua foto berkas lokal di public/venues, tanpa hotlink', () => {
    expect(photos.length).toBeGreaterThan(0);
    for (const photo of photos) {
      expect(photo.url).toMatch(/^\/venues\/[a-z0-9-]+\/[^/]+\.(jpe?g|png|webp|avif)$/);
      expect(existsSync(path.join(process.cwd(), 'public', photo.url))).toBe(true);
    }
  });

  it('foto dari halaman publik selalu membawa kredit sumber', () => {
    const entries = rawData.venues.flatMap((v) => v.foto);
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      const photo = photos.find((p) => p.url === entry.file);
      expect(photo, entry.file).toBeDefined();
      expect(photo!.alt).toBe(entry.alt);
      expect(photo!.sumber).toEqual({ nama: expect.any(String), url: entry.source_url });
      expect(photo!.sumber!.url).toMatch(/^https:\/\//);
    }
  });

  it('nama sumber dibuat singkat', () => {
    const names = new Set(photos.flatMap((p) => (p.sumber ? [p.sumber.nama] : [])));
    expect([...names].sort()).toEqual(['AYO Indonesia', 'BPPLOP Jateng', 'Saraga', 'Trip.com']);
  });
});
