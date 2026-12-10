import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  formatPerubahan,
  hitungPerubahan,
  type Perubahan,
} from '@/lib/admin/rentang';
import { cn } from '@/lib/format';

/** Kartu KPI (DESIGN-ADMIN §5.1): angka, perubahan dengan panah dan tanda, definisi di (i). */
export function KartuKpi({
  label,
  nilai,
  angka,
  angkaLalu,
  banding,
  labelBanding,
  definisi,
  perkiraan,
  href,
  kebalik,
  testId,
}: {
  label: string;
  /** Teks angka yang sudah diformat. */
  nilai: string;
  angka: number | null;
  angkaLalu: number | null;
  banding: boolean;
  labelBanding: string;
  definisi: string;
  perkiraan?: boolean;
  href?: string;
  /** Naik justru buruk (pembatalan, refund): warna dibalik. */
  kebalik?: boolean;
  testId?: string;
}) {
  const p = hitungPerubahan(angka, angkaLalu);
  const isi = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-muted text-[13px] font-medium">
          {label}
          {perkiraan ? <span className="ml-1 text-[11px]">(perkiraan)</span> : null}
        </p>
        <span
          className="text-muted inline-flex h-5 w-5 shrink-0 cursor-help items-center justify-center rounded-full border text-[11px] font-bold"
          title={definisi}
          aria-label={`Definisi: ${definisi}`}
          role="img"
        >
          i
        </span>
      </div>
      <p
        className="font-display text-ink mt-1 text-[26px] leading-tight font-extrabold tabular-nums sm:text-[28px]"
        data-testid={testId}
      >
        {nilai}
      </p>
      {banding ? <BarisPerubahan p={p} label={labelBanding} kebalik={kebalik} /> : null}
    </>
  );

  const kelas =
    'border-border block rounded-[14px] border bg-white p-4 transition-colors duration-[120ms]';
  return href ? (
    <Link href={href} className={cn(kelas, 'hover:border-border-strong')}>
      {isi}
    </Link>
  ) : (
    <div className={kelas}>{isi}</div>
  );
}

export function BarisPerubahan({
  p,
  label,
  kebalik,
}: {
  p: Perubahan;
  label: string;
  kebalik?: boolean;
}) {
  const baik = kebalik ? p.arah === 'turun' : p.arah === 'naik' || p.arah === 'baru';
  const buruk = kebalik ? p.arah === 'naik' || p.arah === 'baru' : p.arah === 'turun';
  const ikon = p.arah === 'naik' || p.arah === 'baru' ? '▲' : p.arah === 'turun' ? '▼' : '–';
  return (
    <p
      className={cn(
        'mt-1 text-[12px] font-medium tabular-nums',
        baik ? 'text-[#15803D]' : buruk ? 'text-[#B91C1C]' : 'text-muted',
      )}
    >
      <span aria-hidden>{ikon}</span> {formatPerubahan(p)}{' '}
      <span className="text-muted font-normal">{label}</span>
    </p>
  );
}

export function GridKpi({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6 [&>*]:min-w-0">
      {children}
    </div>
  );
}
