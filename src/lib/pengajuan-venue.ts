/**
 * Validasi formulir pengajuan venue (/daftar-venue). Fungsi murni: dipakai store prototipe di
 * browser dan server action Supabase, diuji di `src/lib/__tests__/pengajuan-venue.test.ts`.
 */
import { KECAMATAN_SEMARANG } from '@/data/kecamatan';
import { normalisasiWa } from '@/lib/booking-wa';

export interface InputPengajuanVenue {
  namaPemilik: string;
  noWa: string;
  email: string;
  namaVenue: string;
  kecamatan: string;
  alamat: string;
  jumlahLapangan: number;
  pengelolaResmi: boolean;
}

export interface PengajuanVenueBersih {
  namaPemilik: string;
  /** Format 62812…, sama dengan `private.normalisasi_wa`. */
  noWa: string;
  email: string;
  namaVenue: string;
  kecamatan: string;
  alamat: string;
  jumlahLapangan: number;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function teks(v: unknown, maks: number): string {
  return typeof v === 'string' ? v.trim().slice(0, maks) : '';
}

export function validasiPengajuanVenue(
  input: InputPengajuanVenue,
): { ok: true; data: PengajuanVenueBersih } | { ok: false; pesan: string } {
  const namaPemilik = teks(input?.namaPemilik, 80);
  const namaVenue = teks(input?.namaVenue, 120);
  const email = teks(input?.email, 120).toLowerCase();
  const alamat = teks(input?.alamat, 300);
  const kecamatan = teks(input?.kecamatan, 60);
  const noWa = normalisasiWa(teks(input?.noWa, 32));
  const jumlahLapangan = input?.jumlahLapangan;

  if (namaPemilik.length < 2) return { ok: false, pesan: 'Nama pemilik minimal 2 karakter.' };
  if (!noWa) {
    return { ok: false, pesan: 'Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890.' };
  }
  if (!EMAIL_PATTERN.test(email)) return { ok: false, pesan: 'Format email tidak valid.' };
  if (namaVenue.length < 3) return { ok: false, pesan: 'Nama venue minimal 3 karakter.' };
  if (!kecamatan) return { ok: false, pesan: 'Pilih kecamatan.' };
  if (!(KECAMATAN_SEMARANG as readonly string[]).includes(kecamatan)) {
    return { ok: false, pesan: 'Kecamatan harus di Kota Semarang.' };
  }
  if (alamat.length < 5) return { ok: false, pesan: 'Alamat minimal 5 karakter.' };
  if (
    typeof jumlahLapangan !== 'number' ||
    !Number.isInteger(jumlahLapangan) ||
    jumlahLapangan < 1 ||
    jumlahLapangan > 12
  ) {
    return { ok: false, pesan: 'Jumlah lapangan 1–12.' };
  }
  if (input?.pengelolaResmi !== true) {
    return { ok: false, pesan: 'Pengajuan hanya untuk pemilik atau pengelola resmi venue.' };
  }
  return {
    ok: true,
    data: { namaPemilik, noWa, email, namaVenue, kecamatan, alamat, jumlahLapangan },
  };
}

/** Daftar kecamatan untuk pilihan formulir. */
export const DAFTAR_KECAMATAN: readonly string[] = KECAMATAN_SEMARANG;
