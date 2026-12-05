'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { cn } from '@/lib/format';

/** Data URL PNG kode QR, dibuat di browser dengan library `qrcode` (tanpa layanan luar). */
export function useQrDataUrl(value: string, size = 180): string | null {
  const [result, setResult] = useState<{ value: string; url: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, { width: size * 2, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (!cancelled) setResult({ value, url });
      })
      .catch(() => {
        if (!cancelled) setResult(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  return result?.value === value ? result.url : null;
}

/** Gambar kode QR. Selama QR dibuat, tampil kotak abu-abu seukuran QR. */
export function QrImage({
  value,
  size = 180,
  alt,
  className,
}: {
  value: string;
  size?: number;
  alt: string;
  className?: string;
}) {
  const url = useQrDataUrl(value, size);

  if (!url) {
    return (
      <div
        aria-hidden="true"
        className={cn('rounded-control bg-slot-booked animate-pulse', className)}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      width={size}
      height={size}
      className={cn('rounded-control bg-surface', className)}
    />
  );
}
