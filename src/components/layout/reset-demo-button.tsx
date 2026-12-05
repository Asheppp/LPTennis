'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/format';
import { resetDemoDataAndReload } from '@/lib/store';

/**
 * Tombol "Reset data demo": menghapus semua kunci `lptennis:` di browser ini lalu memuat ulang.
 * Klik pertama meminta konfirmasi supaya tidak terhapus tanpa sengaja.
 */
export function ResetDemoButton({
  className,
  tone = 'light',
}: {
  className?: string;
  tone?: 'light' | 'dark';
}) {
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const id = window.setTimeout(() => setConfirming(false), 5000);
    return () => window.clearTimeout(id);
  }, [confirming]);

  return (
    <button
      type="button"
      onClick={() => (confirming ? resetDemoDataAndReload() : setConfirming(true))}
      className={cn(
        'rounded-control inline-flex min-h-[44px] cursor-pointer items-center justify-center border px-4 text-[13px] font-semibold transition-colors',
        tone === 'dark'
          ? 'border-navy-600 text-muted-dark hover:bg-navy-700 hover:text-surface'
          : 'border-border-strong bg-surface text-ink hover:bg-bg',
        confirming && 'border-danger-border bg-danger-bg text-danger hover:bg-danger-bg',
        className,
      )}
    >
      {confirming ? 'Yakin? Klik lagi untuk reset' : 'Reset data demo'}
    </button>
  );
}
