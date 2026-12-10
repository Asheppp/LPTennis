import { describe, expect, it } from 'vitest';
import { pesanETiket, pesanKodeWa, samarkanTujuan } from '@/lib/notifikasi/pesan';

describe('pesan notifikasi (Tahap 7)', () => {
  it('membentuk pesan e-tiket berisi detail jadwal dan tautan', () => {
    const p = pesanETiket('email', 'andi@contoh.com', {
      kode: 'LPT-7K3Q9',
      nama: 'Andi Wijaya',
      venue: 'OnoSant Tennis Court',
      lapangan: 'Lapangan 1',
      tanggalLabel: 'Sabtu, 12 Desember 2026',
      jamLabel: '19.00 – 21.00',
      total: 'Rp 300.000',
      tautan: 'https://lptennis.example/tiket/LPT-7K3Q9?t=abc',
    });
    expect(p.saluran).toBe('email');
    expect(p.tujuan).toBe('andi@contoh.com');
    expect(p.judul).toContain('LPT-7K3Q9');
    expect(p.judul).toContain('OnoSant Tennis Court');
    expect(p.isi).toContain('Halo Andi Wijaya');
    expect(p.isi).toContain('19.00 – 21.00 WIB');
    expect(p.isi).toContain('Rp 300.000');
    expect(p.isi).toContain('https://lptennis.example/tiket/LPT-7K3Q9?t=abc');
  });

  it('membentuk pesan kode verifikasi WhatsApp 6 digit', () => {
    const p = pesanKodeWa('6281234567890', '482910');
    expect(p.saluran).toBe('whatsapp');
    expect(p.tujuan).toBe('6281234567890');
    expect(p.isi).toContain('482910');
    expect(p.isi).toContain('10 menit');
  });

  it('menyamarkan alamat email dan nomor WhatsApp', () => {
    expect(samarkanTujuan('email', 'andi@contoh.com')).toBe('an***@contoh.com');
    expect(samarkanTujuan('email', 'a@b.id')).toBe('a***@b.id');
    expect(samarkanTujuan('whatsapp', '6281234567890')).toBe('62812****7890');
    expect(samarkanTujuan('whatsapp', '12345')).toBe('****');
  });
});
