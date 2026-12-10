'use client';

import { useEffect, useState } from 'react';
import { formatJam, formatRupiah } from '@/lib/format';
import { formatWibDateLabel } from '@/lib/timezone';
import type { StatusSlot } from '@/lib/mitra/data';

export const STATUS_SLOT: Record<StatusSlot, { label: string; className: string }> = {
  konfirmasi: {
    label: 'Menunggu konfirmasi',
    className: 'bg-status-member text-ink border-status-member',
  },
  bayar: { label: 'Menunggu bayar', className: 'bg-status-wait text-ink border-status-wait' },
  lunas: { label: 'Lunas', className: 'bg-status-paid text-surface border-status-paid' },
  selesai: { label: 'Selesai', className: 'bg-status-paid/70 text-surface border-status-paid/70' },
  diblokir: {
    label: 'Diblokir',
    className: 'bg-status-blocked text-surface border-status-blocked',
  },
  lewat: { label: 'Lewat', className: 'bg-bg text-muted border-border border-dashed' },
  kosong: {
    label: 'Kosong',
    className: 'bg-status-empty text-ink border-border hover:border-navy-600',
  },
};

export const STATUS_BOOKING: Record<string, { label: string; className: string }> = {
  menunggu_konfirmasi: { label: 'Menunggu konfirmasi', className: 'bg-status-member text-ink' },
  menunggu_bayar: { label: 'Menunggu bayar', className: 'bg-status-wait text-ink' },
  lunas: { label: 'Lunas', className: 'bg-status-paid text-surface' },
  selesai: { label: 'Selesai', className: 'bg-status-paid/70 text-surface' },
  ditolak: { label: 'Ditolak', className: 'bg-danger-bg text-danger' },
  batal: { label: 'Dibatalkan', className: 'bg-danger-bg text-danger' },
  hangus: { label: 'Hangus', className: 'bg-bg text-muted' },
};

export function labelJam(jam: number): string {
  return `${String(jam).padStart(2, '0')}.00`;
}

export function jamSelesai(jamMulai: number, durasi: number): string {
  const akhir = jamMulai + durasi;
  return akhir === 24 ? '24.00' : formatJam(akhir);
}

export function tanggalJam(tanggal: string, jamMulai: number, durasi: number): string {
  return `${formatWibDateLabel(tanggal).fullLabel} · ${labelJam(jamMulai)}–${jamSelesai(jamMulai, durasi)}`;
}

/** Nomor WA untuk ditampilkan di layar (lengkap hanya dipakai di tautan chat). */
export function samarkanWa(wa: string): string {
  const angka = wa.replace(/[^0-9]/g, '');
  if (angka.length < 8) return '••••';
  return `0${angka.slice(2, 5)}••••${angka.slice(-4)}`;
}

export function isiTemplate(template: string, data: Record<string, string>): string {
  return template.replace(/\{([a-z_]+)\}/g, (utuh, kunci: string) =>
    kunci in data ? data[kunci]! : utuh,
  );
}

export function tautanWa(noWa: string, pesan: string): string {
  const angka = noWa.replace(/[^0-9]/g, '').replace(/^0/, '62');
  return `https://wa.me/${angka}?text=${encodeURIComponent(pesan)}`;
}

function sisaMenit(target: string): { teks: string; lewat: boolean } {
  const selisih = new Date(target).getTime() - Date.now();
  if (Number.isNaN(selisih)) return { teks: '-', lewat: true };
  if (selisih <= 0) return { teks: 'Batas waktu lewat', lewat: true };
  const menit = Math.floor(selisih / 60_000);
  const detik = Math.floor((selisih % 60_000) / 1000);
  if (menit >= 60) {
    const jam = Math.floor(menit / 60);
    return { teks: `Sisa ${jam} jam ${menit % 60} menit`, lewat: false };
  }
  return { teks: `Sisa ${menit} menit ${String(detik).padStart(2, '0')} detik`, lewat: false };
}

/** Hitung mundur batas konfirmasi/bayar; berhenti setelah lewat. */
export function HitungMundur({ target }: { target: string | null }) {
  const [sekarang, setSekarang] = useState<number | null>(null);

  useEffect(() => {
    // Pembaruan pertama dijadwalkan (bukan sinkron) agar tidak memicu render berantai.
    const mulai = window.setTimeout(() => setSekarang(Date.now()), 0);
    const id = window.setInterval(() => setSekarang(Date.now()), 1000);
    return () => {
      window.clearTimeout(mulai);
      window.clearInterval(id);
    };
  }, []);

  if (!target) return <span className="text-muted text-[13px]">Tanpa batas waktu</span>;
  // Sebelum hidrasi selesai, tampilkan teks netral (bukan tanggal dari server).
  if (sekarang === null) return <span className="text-muted text-[13px]">Menghitung...</span>;

  const sisa = sisaMenit(target);
  return (
    <span
      className={
        sisa.lewat ? 'text-danger text-[13px] font-semibold' : 'text-ink text-[13px] font-semibold'
      }
    >
      {sisa.teks}
    </span>
  );
}

export function BadgeStatus({ status }: { status: string }) {
  const gaya = STATUS_BOOKING[status] ?? { label: status, className: 'bg-bg text-muted' };
  return (
    <span
      className={`rounded-pill inline-flex items-center px-2.5 py-1 text-[12px] font-semibold ${gaya.className}`}
    >
      {gaya.label}
    </span>
  );
}

export function Total({ jumlah }: { jumlah: number }) {
  return <span className="font-display text-ink font-extrabold">{formatRupiah(jumlah)}</span>;
}
