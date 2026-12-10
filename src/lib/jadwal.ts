import { formatJam } from '@/lib/format';
import { formatWibDateLabel } from '@/lib/timezone';

/**
 * Format jam main yang dipakai Dashboard Mitra dan panel admin. Fungsi murni tanpa
 * `'use client'`, jadi bisa dipanggil di server component.
 */

export function labelJam(jam: number): string {
  return `${String(jam).padStart(2, '0')}.00`;
}

export function jamSelesai(jamMulai: number, durasi: number): string {
  const akhir = jamMulai + durasi;
  return akhir === 24 ? '24.00' : formatJam(akhir);
}

/** "Sabtu, 12 Desember 2026 · 07.00–09.00" */
export function tanggalJam(tanggal: string, jamMulai: number, durasi: number): string {
  return `${formatWibDateLabel(tanggal).fullLabel} · ${labelJam(jamMulai)}–${jamSelesai(jamMulai, durasi)}`;
}
