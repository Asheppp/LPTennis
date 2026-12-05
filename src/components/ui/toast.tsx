'use client';

import { useSyncExternalStore } from 'react';
import { cn } from '@/lib/format';
import { errorMessage } from '@/lib/store/errors';

export type ToastTone = 'info' | 'success' | 'danger';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const TOAST_DURATION_MS = 4500;
const EMPTY: ToastItem[] = [];
let toasts: ToastItem[] = EMPTY;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

/** Menampilkan notifikasi singkat, misal "E-tiket dikirim ke WhatsApp (simulasi)". */
export function showToast(message: string, tone: ToastTone = 'info'): void {
  const id = nextId++;
  toasts = [...toasts.slice(-2), { id, message, tone }];
  emit();
  if (typeof window !== 'undefined') {
    window.setTimeout(() => dismissToast(id), TOAST_DURATION_MS);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Wadah toast global. Dipasang sekali di root layout, tetap ada saat pindah halaman. */
/**
 * Menjalankan aksi yang menulis data demo. Toast sukses hanya muncul kalau aksi berhasil;
 * kalau gagal (misalnya penyimpanan browser penuh) muncul toast error dengan pesan yang jelas.
 */
export function runAction(
  action: () => void,
  success?: string,
  fallback = 'Gagal menyimpan perubahan.',
): boolean {
  try {
    action();
  } catch (err) {
    showToast(errorMessage(err, fallback), 'danger');
    return false;
  }
  if (success) showToast(success);
  return true;
}

export function Toaster() {
  const items = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => EMPTY,
  );

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4"
    >
      {items.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'rounded-control shadow-card pointer-events-auto flex w-full max-w-sm items-start gap-3 border px-4 py-3 text-[14px] font-medium motion-safe:animate-[lp-page-enter_200ms_ease-out]',
            toast.tone === 'danger'
              ? 'border-danger-border bg-danger-bg text-danger'
              : toast.tone === 'success'
                ? 'border-navy-900 bg-navy-900 text-surface'
                : 'border-border bg-surface text-ink',
          )}
        >
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Tutup notifikasi"
            className="-my-1 -mr-1 inline-flex min-h-[32px] min-w-[32px] cursor-pointer items-center justify-center rounded-xs text-[16px] opacity-80 hover:opacity-100"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
