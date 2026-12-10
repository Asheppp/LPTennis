import 'server-only';
import { redirect } from 'next/navigation';
import { KECAMATAN_SEMARANG } from '@/data/kecamatan';
import { ambilDaftarVenueRingkas } from '@/lib/admin/data';
import { bacaFilter, bacaRentang, type FilterAdmin, type Rentang } from '@/lib/admin/rentang';
import { SUMBER_KUNJUNGAN } from '@/lib/analytics/sumber';
import { ambilProfilSesi, type Peran } from '@/lib/auth/sesi';

export type ParamHalaman = Record<string, string | string[] | undefined>;

export function bacaHalaman(sp: ParamHalaman): { r: Rentang; f: FilterAdmin } {
  return { r: bacaRentang(sp), f: bacaFilter(sp) };
}

export function ambilTeks(sp: ParamHalaman, kunci: string): string | undefined {
  const v = sp[kunci];
  return Array.isArray(v) ? v[0] : v;
}

export function bacaSatuan(sp: ParamHalaman, bawaan: 'hari' | 'minggu' | 'bulan' = 'hari') {
  const s = ambilTeks(sp, 'satuan');
  return s === 'hari' || s === 'minggu' || s === 'bulan' ? s : bawaan;
}

export function bacaNomorHalaman(sp: ParamHalaman): number {
  const n = Number.parseInt(ambilTeks(sp, 'hal') ?? '1', 10);
  return Number.isFinite(n) && n >= 1 && n <= 10_000 ? n : 1;
}

/** Pilihan di panel filter (venue, kecamatan, sumber). */
export async function opsiFilter() {
  const venue = await ambilDaftarVenueRingkas().catch(() => []);
  return {
    venue: venue.map((v) => ({ id: v.id, nama: v.nama })),
    kecamatan: [...KECAMATAN_SEMARANG],
    sumber: [...SUMBER_KUNJUNGAN],
  };
}

/** Label pembanding: "vs 7 hari sebelumnya". */
export function labelBanding(r: Rentang): string {
  const n = Math.round((Date.parse(r.sampai) - Date.parse(r.dari)) / 86_400_000) + 1;
  return n === 1 ? 'vs hari sebelumnya' : `vs ${n} hari sebelumnya`;
}

/** Muat data halaman tanpa melempar: { ok: true, data } atau { ok: false, pesan }. */
export async function muat<T>(
  janji: Promise<T>,
): Promise<{ ok: true; data: T } | { ok: false; pesan: string }> {
  try {
    return { ok: true, data: await janji };
  } catch (err) {
    return { ok: false, pesan: err instanceof Error ? err.message : 'Terjadi gangguan.' };
  }
}

/** Peran pengguna panel admin yang sedang masuk ('admin' atau 'pemantau'; layout sudah menjaga). */
export async function peranPanel(): Promise<Peran> {
  return (await ambilProfilSesi())?.peran ?? 'pemain';
}

/**
 * Halaman operasional, data pribadi, log, dan pengaturan hanya untuk admin (PRD-ADMIN §2).
 * Pemantau diarahkan kembali ke Ringkasan.
 */
export async function wajibAdminPenuh(): Promise<void> {
  if ((await peranPanel()) !== 'admin') redirect('/admin');
}
