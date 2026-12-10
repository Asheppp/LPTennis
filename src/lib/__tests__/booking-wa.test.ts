import { describe, expect, it } from 'vitest';
import {
  formatRentangJam,
  isiTemplate,
  jamSelesai,
  normalisasiWa,
  pilihanDurasi,
  sesuaikanDurasi,
  tautanWa,
  TEMPLATE_KONFIRMASI_BAWAAN,
  variabelTakDikenal,
  type SlotJam,
} from '@/lib/booking-wa';

describe('normalisasi nomor WhatsApp', () => {
  it('menerima format 0812…, +62 812…, 62812…, dan 812…', () => {
    expect(normalisasiWa('0812-3456-7890')).toBe('6281234567890');
    expect(normalisasiWa('+62 812 3456 7890')).toBe('6281234567890');
    expect(normalisasiWa('6281234567890')).toBe('6281234567890');
    expect(normalisasiWa('81234567890')).toBe('6281234567890');
  });

  it('menolak nomor yang terlalu pendek, terlalu panjang, atau bukan Indonesia', () => {
    expect(normalisasiWa('0812')).toBeNull();
    expect(normalisasiWa('0812345678901234567')).toBeNull();
    expect(normalisasiWa('+1 202 555 0100')).toBeNull();
    expect(normalisasiWa('')).toBeNull();
    expect(normalisasiWa(null)).toBeNull();
  });
});

describe('jam selesai dan durasi yang diizinkan', () => {
  const slots: SlotJam[] = [
    { hour: 18, status: 'empty' },
    { hour: 19, status: 'prime' },
    { hour: 20, status: 'prime' },
    { hour: 21, status: 'booked' },
    { hour: 22, status: 'empty' },
  ];

  it('menghitung jam selesai dan label rentang', () => {
    expect(jamSelesai(19, 2)).toBe(21);
    expect(formatRentangJam(19, 2)).toBe('19.00 – 21.00');
    expect(formatRentangJam(9, 1)).toBe('09.00 – 10.00');
  });

  it('durasi yang menabrak jam terisi dinonaktifkan dengan keterangan', () => {
    const pilihan = pilihanDurasi(slots, 19, 23);
    expect(pilihan.map((p) => p.boleh)).toEqual([true, true, false, false]);
    expect(pilihan[2]!.alasan).toBe('Jam 21.00 sudah terisi');
  });

  it('durasi yang melewati jam tutup dinonaktifkan', () => {
    const pilihan = pilihanDurasi(slots, 22, 23);
    expect(pilihan.map((p) => p.boleh)).toEqual([true, false, false, false]);
    expect(pilihan[1]!.alasan).toBe('Lewat jam tutup 23.00');
  });

  it('tanpa jam mulai, semua durasi nonaktif', () => {
    expect(pilihanDurasi(slots, null, 23).every((p) => !p.boleh)).toBe(true);
  });

  it('durasi dikecilkan ke yang masih boleh saat jam mulai berganti', () => {
    expect(sesuaikanDurasi(pilihanDurasi(slots, 19, 23), 4)).toBe(2);
    expect(sesuaikanDurasi(pilihanDurasi(slots, 18, 23), 2)).toBe(2);
    expect(sesuaikanDurasi(pilihanDurasi(slots, 22, 23), 3)).toBe(1);
  });
});

describe('template dan link wa.me', () => {
  const variabel = {
    kode: 'LPT-7K3Q9',
    nama: 'Raka Pratama',
    venue: 'OnoSant Tennis Court',
    lapangan: 'Lapangan 1 (Hard court, indoor)',
    tanggal: 'Sabtu, 12 Desember 2026',
    jam: '19.00 – 21.00',
    durasi: '2',
    tambahan: 'Sewa raket x2',
    total: 'Rp 330.000',
    link_cek: 'https://lptennis.example/cek-pesanan?kode=LPT-7K3Q9',
  };

  it('mengisi semua variabel template konfirmasi', () => {
    const pesan = isiTemplate(TEMPLATE_KONFIRMASI_BAWAAN, variabel);
    expect(pesan).toContain('Kode booking : LPT-7K3Q9');
    expect(pesan).toContain('Jam          : 19.00 – 21.00 (2 jam)');
    expect(pesan).not.toMatch(/\{[a-z_]+\}/);
  });

  it('variabel yang tidak dikenal dibiarkan dan bisa dideteksi', () => {
    expect(isiTemplate('Halo {nama}, {salah_ketik}', { nama: 'Raka' })).toBe(
      'Halo Raka, {salah_ketik}',
    );
    expect(variabelTakDikenal('Halo {nama}, {salah_ketik}', ['nama'])).toEqual(['salah_ketik']);
  });

  it('link wa.me memakai nomor 62… dan pesan yang di-encode', () => {
    const pesan = isiTemplate(TEMPLATE_KONFIRMASI_BAWAAN, variabel);
    const link = tautanWa('0812-0000-1111', pesan);
    expect(link.startsWith('https://wa.me/6281200001111?text=')).toBe(true);
    const text = new URL(link).searchParams.get('text');
    expect(text).toBe(pesan);
    expect(link).toContain(encodeURIComponent('Kode booking : LPT-7K3Q9'));
    expect(link).not.toContain(' ');
  });

  it('nomor tujuan tidak valid ditolak (tidak membuka link kosong)', () => {
    expect(() => tautanWa('', 'halo')).toThrow();
  });
});
