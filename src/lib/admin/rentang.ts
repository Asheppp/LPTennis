/**
 * Rentang tanggal, filter global, dan perhitungan perubahan untuk panel admin (PRD-ADMIN §6.6,
 * DESIGN-ADMIN §3–5). Fungsi murni: dipakai di server dan browser, diuji di
 * `src/lib/__tests__/admin-rentang.test.ts`. Semua tanggal berupa string `YYYY-MM-DD` (WIB).
 */
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';

export const PRESET_RENTANG = [
  { id: 'hari-ini', label: 'Hari ini' },
  { id: 'kemarin', label: 'Kemarin' },
  { id: '7-hari', label: '7 hari' },
  { id: '30-hari', label: '30 hari' },
  { id: 'bulan-ini', label: 'Bulan ini' },
  { id: 'bulan-lalu', label: 'Bulan lalu' },
  { id: 'tahun-ini', label: 'Tahun ini' },
] as const;

export type IdPreset = (typeof PRESET_RENTANG)[number]['id'];

export interface Rentang {
  dari: string;
  sampai: string;
  /** Preset yang cocok, atau 'kustom'. */
  preset: IdPreset | 'kustom';
  banding: boolean;
}

export interface FilterAdmin {
  venue: string[];
  kecamatan: string[];
  perangkat: string[];
  sumber: string[];
}

export const FILTER_KOSONG: FilterAdmin = { venue: [], kecamatan: [], perangkat: [], sumber: [] };

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;
const MAKS_HARI = 800;

function tanggalValid(nilai: string | null | undefined): string | null {
  if (!nilai || !POLA_TANGGAL.test(nilai)) return null;
  const d = new Date(`${nilai}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== nilai ? null : nilai;
}

/** Jumlah hari inklusif. */
export function panjangHari(dari: string, sampai: string): number {
  const a = Date.parse(`${dari}T00:00:00Z`);
  const b = Date.parse(`${sampai}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000) + 1;
}

export function rentangPreset(preset: IdPreset, hariIni: string): { dari: string; sampai: string } {
  const [tahun, bulan] = hariIni.split('-').map(Number) as [number, number];
  const awalBulan = `${tahun}-${String(bulan).padStart(2, '0')}-01`;
  switch (preset) {
    case 'hari-ini':
      return { dari: hariIni, sampai: hariIni };
    case 'kemarin': {
      const kemarin = addDaysToWibDateString(hariIni, -1);
      return { dari: kemarin, sampai: kemarin };
    }
    case '7-hari':
      return { dari: addDaysToWibDateString(hariIni, -6), sampai: hariIni };
    case '30-hari':
      return { dari: addDaysToWibDateString(hariIni, -29), sampai: hariIni };
    case 'bulan-ini':
      return { dari: awalBulan, sampai: hariIni };
    case 'bulan-lalu': {
      const akhirLalu = addDaysToWibDateString(awalBulan, -1);
      return { dari: `${akhirLalu.slice(0, 7)}-01`, sampai: akhirLalu };
    }
    case 'tahun-ini':
      return { dari: `${tahun}-01-01`, sampai: hariIni };
  }
}

function cocokkanPreset(dari: string, sampai: string, hariIni: string): IdPreset | 'kustom' {
  for (const p of PRESET_RENTANG) {
    const r = rentangPreset(p.id, hariIni);
    if (r.dari === dari && r.sampai === sampai) return p.id;
  }
  return 'kustom';
}

type ParamCari = Record<string, string | string[] | undefined>;

function ambil(sp: ParamCari, kunci: string): string | undefined {
  const v = sp[kunci];
  return Array.isArray(v) ? v[0] : v;
}

/** Rentang dari URL (`?rentang=7-hari` atau `?dari=…&sampai=…`). Bawaan: 7 hari terakhir. */
export function bacaRentang(sp: ParamCari, hariIni: string = getWibTodayString()): Rentang {
  const banding = ambil(sp, 'banding') !== '0';
  const preset = ambil(sp, 'rentang');
  if (preset && PRESET_RENTANG.some((p) => p.id === preset)) {
    return { ...rentangPreset(preset as IdPreset, hariIni), preset: preset as IdPreset, banding };
  }
  const dari = tanggalValid(ambil(sp, 'dari'));
  const sampai = tanggalValid(ambil(sp, 'sampai'));
  if (dari && sampai && dari <= sampai && panjangHari(dari, sampai) <= MAKS_HARI) {
    return { dari, sampai, preset: cocokkanPreset(dari, sampai, hariIni), banding };
  }
  return { ...rentangPreset('7-hari', hariIni), preset: '7-hari', banding };
}

/** Periode sebelumnya yang sama panjang, tepat sebelum `dari`. */
export function periodeSebelumnya(dari: string, sampai: string): { dari: string; sampai: string } {
  const n = panjangHari(dari, sampai);
  return { dari: addDaysToWibDateString(dari, -n), sampai: addDaysToWibDateString(dari, -1) };
}

function daftar(sp: ParamCari, kunci: string, pola: RegExp): string[] {
  const mentah = ambil(sp, kunci);
  if (!mentah) return [];
  return [...new Set(mentah.split(',').map((s) => s.trim()))]
    .filter((s) => s && pola.test(s))
    .slice(0, 30);
}

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POLA_TEKS = /^[\p{L}\p{N} .'()-]{1,60}$/u;

export function bacaFilter(sp: ParamCari): FilterAdmin {
  return {
    venue: daftar(sp, 'venue', POLA_UUID),
    kecamatan: daftar(sp, 'kecamatan', POLA_TEKS),
    perangkat: daftar(sp, 'perangkat', /^(hp|tablet|desktop)$/),
    sumber: daftar(sp, 'sumber', POLA_TEKS),
  };
}

export function filterAktif(f: FilterAdmin): boolean {
  return f.venue.length + f.kecamatan.length + f.perangkat.length + f.sumber.length > 0;
}

/** Parameter URL untuk rentang + filter (dipakai tautan antarhalaman rekap). */
export function paramRekap(r: Rentang, f: FilterAdmin, tambahan: Record<string, string> = {}) {
  const p = new URLSearchParams();
  if (r.preset !== 'kustom') p.set('rentang', r.preset);
  else {
    p.set('dari', r.dari);
    p.set('sampai', r.sampai);
  }
  if (!r.banding) p.set('banding', '0');
  for (const k of ['venue', 'kecamatan', 'perangkat', 'sumber'] as const) {
    if (f[k].length) p.set(k, f[k].join(','));
  }
  for (const [k, v] of Object.entries(tambahan)) p.set(k, v);
  return p;
}

// Perubahan dibanding periode sebelumnya --------------------------------------------------------

export type ArahPerubahan = 'naik' | 'turun' | 'tetap' | 'baru' | 'kosong';

export interface Perubahan {
  /** Persen perubahan (mis. 18.2), null bila tidak bisa dihitung. */
  persen: number | null;
  arah: ArahPerubahan;
}

/**
 * Perubahan persen (DESIGN-ADMIN §4): di bawah ±1% dianggap tetap. Dari 0 ke angka positif
 * ditandai "baru" (persen tidak terdefinisi). Nilai null = data tidak tersedia.
 */
export function hitungPerubahan(saatIni: number | null, sebelumnya: number | null): Perubahan {
  if (saatIni === null || sebelumnya === null) return { persen: null, arah: 'kosong' };
  if (sebelumnya === 0) {
    return saatIni === 0 ? { persen: 0, arah: 'tetap' } : { persen: null, arah: 'baru' };
  }
  const persen = Math.round(((saatIni - sebelumnya) / Math.abs(sebelumnya)) * 1000) / 10;
  if (Math.abs(persen) < 1) return { persen, arah: 'tetap' };
  return { persen, arah: persen > 0 ? 'naik' : 'turun' };
}

// Format angka (DESIGN-ADMIN §3) ----------------------------------------------------------------

const angkaId = new Intl.NumberFormat('id-ID');
const desimalId = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** 12.480 */
export function formatAngka(n: number | null | undefined): string {
  return n === null || n === undefined ? '–' : angkaId.format(n);
}

/** 4,8% */
export function formatPersen(n: number | null | undefined): string {
  return n === null || n === undefined ? '–' : `${desimalId.format(n)}%`;
}

/** +18,2% / −3,1% */
export function formatPerubahan(p: Perubahan): string {
  if (p.arah === 'baru') return 'baru';
  if (p.persen === null) return '–';
  if (p.arah === 'tetap') return `${desimalId.format(Math.abs(p.persen))}%`;
  return `${p.persen > 0 ? '+' : '−'}${desimalId.format(Math.abs(p.persen))}%`;
}

/** 9 Des 2026 (tahun disembunyikan bila `tanpaTahun`). */
export function formatTanggalPendek(tanggal: string, tanpaTahun = false): string {
  const [t, b, h] = tanggal.slice(0, 10).split('-').map(Number) as [number, number, number];
  return `${h} ${BULAN[b - 1]}${tanpaTahun ? '' : ` ${t}`}`;
}

/** "1 Des – 7 Des 2026", "9 Des 2026" bila satu hari. */
export function labelRentang(dari: string, sampai: string): string {
  if (dari === sampai) return formatTanggalPendek(dari);
  const tahunSama = dari.slice(0, 4) === sampai.slice(0, 4);
  return `${formatTanggalPendek(dari, tahunSama)} – ${formatTanggalPendek(sampai)}`;
}

/** Waktu WIB singkat: "9 Des 2026, 19.05". */
export function formatWaktu(iso: string | null | undefined): string {
  if (!iso) return '–';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));
}

// Bulan (pencairan dan laporan bulanan, Tahap 7) ------------------------------------------------

const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const POLA_BULAN = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Bulan "YYYY-MM" dari query; bawaan bulan lalu (WIB). Bulan setelah bulan ini ditolak. */
export function bacaBulan(teks: string | undefined, hariIni: string = getWibTodayString()): string {
  const bulanIni = hariIni.slice(0, 7);
  if (teks && POLA_BULAN.test(teks) && teks <= bulanIni) return teks;
  return geserBulan(bulanIni, -1);
}

export function geserBulan(bulan: string, n: number): string {
  const [t, b] = bulan.split('-').map(Number) as [number, number];
  const total = t * 12 + (b - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

/** Tanggal pertama dan terakhir bulan. */
export function rentangBulan(bulan: string): { dari: string; sampai: string } {
  const [t, b] = bulan.split('-').map(Number) as [number, number];
  const hariTerakhir = new Date(Date.UTC(t, b, 0)).getUTCDate();
  return { dari: `${bulan}-01`, sampai: `${bulan}-${String(hariTerakhir).padStart(2, '0')}` };
}

/** "November 2026" */
export function labelBulan(bulan: string): string {
  const [t, b] = bulan.split('-').map(Number) as [number, number];
  return `${NAMA_BULAN[b - 1]} ${t}`;
}

/** `n` bulan terakhir sampai bulan ini, terbaru dulu. */
export function daftarBulan(hariIni: string = getWibTodayString(), n = 12): string[] {
  const bulanIni = hariIni.slice(0, 7);
  return Array.from({ length: n }, (_, i) => geserBulan(bulanIni, -i));
}
