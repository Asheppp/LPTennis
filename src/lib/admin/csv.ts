/**
 * Pembuat CSV ekspor admin (Tahap 6). Dipakai route `/admin/ekspor` di server.
 * - Pemisah koma, baris CRLF, diawali BOM supaya Excel membaca UTF-8 dengan benar.
 * - Nilai yang diawali = + - @ (atau tab/CR) diberi awalan ' supaya tidak dijalankan sebagai
 *   rumus saat dibuka di spreadsheet (CSV injection).
 */

export interface KolomCsv<T> {
  judul: string;
  nilai: (baris: T) => string | number | boolean | null | undefined;
}

const AWALAN_RUMUS = /^[=+\-@\t\r]/;

export function selCsv(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v === 'boolean') return v ? 'ya' : 'tidak';
  let s = v;
  if (AWALAN_RUMUS.test(s)) s = `'${s}`;
  return /[",\r\n']/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function keCsv<T>(kolom: KolomCsv<T>[], baris: T[]): string {
  const kepala = kolom.map((k) => selCsv(k.judul)).join(',');
  const isi = baris.map((b) => kolom.map((k) => selCsv(k.nilai(b))).join(','));
  return `\uFEFF${[kepala, ...isi].join('\r\n')}\r\n`;
}

/** Nama berkas aman: lptennis-booking-2026-12-01_2026-12-07.csv */
export function namaBerkasCsv(jenis: string, dari?: string, sampai?: string): string {
  const bagian = ['lptennis', jenis.replace(/[^a-z0-9-]/gi, '')];
  if (dari && sampai) bagian.push(dari === sampai ? dari : `${dari}_${sampai}`);
  return `${bagian.join('-')}.csv`;
}
