import { describe, expect, it } from 'vitest';
import type { BookingPublik } from '@/lib/booking-wa';
import { barisDetailTiket, bungkusTeks, namaBerkasTiket } from '@/lib/tiket-png';

const CONTOH_BOOKING: BookingPublik = {
  kode: 'LPT-MMXNM',
  aksesToken: 'tok-abc',
  status: 'lunas',
  tanggal: '2026-12-11',
  jamMulai: 11,
  durasiJam: 2,
  total: 210000,
  ditahanSampai: null,
  bayarDiTempat: false,
  waDibukaPada: '2026-12-10T10:00:00.000Z',
  dibuatPada: '2026-12-10T09:55:00.000Z',
  checkInPada: null,
  alasanBatal: null,
  venue: {
    nama: 'OnoSant Tennis Court',
    slug: 'onosant-tennis-court',
    alamat: 'Jl. Unta Raya No.12, Pandean Lamper',
    kecamatan: 'Gayamsari',
    aturan: ['Wajib memakai sepatu tenis dengan sol tidak meninggalkan bekas.'],
  },
  lapangan: {
    nama: 'Lapangan 1 · Hard Court Indoor',
    permukaan: 'hard',
    indoor: true,
  },
  tambahan: [],
  pemesan: { nama: 'Ihsan', noWaSamaran: '0812••••5678' },
  waTujuan: '6281111111111',
  templateKonfirmasi: null,
};

describe('tiket-png helpers', () => {
  it('membungkus kalimat pendek, multi-baris, kata super panjang, dan teks kosong', () => {
    const ukur = (s: string) => s.length * 10;

    expect(bungkusTeks('Lapangan 1', 200, ukur)).toEqual(['Lapangan 1']);
    expect(bungkusTeks('Wajib memakai sepatu tenis non marking', 150, ukur)).toEqual([
      'Wajib memakai',
      'sepatu tenis',
      'non marking',
    ]);
    expect(bungkusTeks('ABCDEFGHIJ', 40, ukur)).toEqual(['ABCD', 'EFGH', 'IJ']);
    expect(bungkusTeks('   ', 100, ukur)).toEqual(['']);
  });

  it('menyusun baris detail booking dengan dan tanpa tambahan', () => {
    const tanpaTambahan = Object.fromEntries(barisDetailTiket(CONTOH_BOOKING));
    expect(tanpaTambahan.Nama).toBe('Ihsan');
    expect(tanpaTambahan.Venue).toBe('OnoSant Tennis Court, Gayamsari');
    expect(tanpaTambahan.Jam).toBe('11.00 – 13.00 WIB (2 jam)');
    expect(tanpaTambahan.Tambahan).toBe('-');
    expect(tanpaTambahan.Total).toMatch(/^Rp\s?210\.000$/);

    const denganTambahan = Object.fromEntries(
      barisDetailTiket({
        ...CONTOH_BOOKING,
        tambahan: [
          { nama: 'Sewa Raket', qty: 2, hargaSatuan: 25000 },
          { nama: 'Bola Tenis', qty: 1, hargaSatuan: 30000 },
        ],
      }),
    );
    expect(denganTambahan.Tambahan).toBe('Sewa Raket ×2, Bola Tenis ×1');
  });

  it('membersihkan karakter tidak aman pada nama berkas tiket', () => {
    expect(namaBerkasTiket('LPT-MMXNM')).toBe('e-tiket-LPT-MMXNM.png');
    expect(namaBerkasTiket('LPT-MMXNM', 'pdf')).toBe('e-tiket-LPT-MMXNM.pdf');
    expect(namaBerkasTiket('../LPT MMXNM?')).toBe('e-tiket-LPTMMXNM.png');
    expect(namaBerkasTiket('   ')).toBe('e-tiket-booking.png');
  });
});
