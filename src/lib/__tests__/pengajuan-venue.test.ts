import { describe, expect, it } from 'vitest';
import { validasiPengajuanVenue } from '@/lib/pengajuan-venue';

const SAH = {
  namaPemilik: '  Sari Handayani ',
  noWa: '0813-1111-2222',
  email: ' Sari@Contoh.Test ',
  namaVenue: 'Lapangan Tenis Contoh',
  kecamatan: 'Tembalang',
  alamat: 'Jl. Contoh Raya No. 5',
  jumlahLapangan: 2,
  pengelolaResmi: true,
};

describe('validasiPengajuanVenue', () => {
  it('merapikan input sah: trim, email huruf kecil, WA dinormalkan ke 62…', () => {
    expect(validasiPengajuanVenue(SAH)).toEqual({
      ok: true,
      data: {
        namaPemilik: 'Sari Handayani',
        noWa: '6281311112222',
        email: 'sari@contoh.test',
        namaVenue: 'Lapangan Tenis Contoh',
        kecamatan: 'Tembalang',
        alamat: 'Jl. Contoh Raya No. 5',
        jumlahLapangan: 2,
      },
    });
  });

  it.each([
    [{ noWa: '12345' }, 'Nomor WhatsApp tidak valid'],
    [{ email: 'bukan-email' }, 'Format email tidak valid'],
    [{ kecamatan: 'Ungaran' }, 'Kota Semarang'],
    [{ kecamatan: '' }, 'Pilih kecamatan'],
    [{ jumlahLapangan: 0 }, '1–12'],
    [{ jumlahLapangan: 2.5 }, '1–12'],
    [{ pengelolaResmi: false }, 'pengelola resmi'],
    [{ namaVenue: 'AB' }, 'Nama venue minimal'],
  ])('menolak %o', (ubah, pesan) => {
    const hasil = validasiPengajuanVenue({ ...SAH, ...ubah });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.pesan).toContain(pesan);
  });
});
