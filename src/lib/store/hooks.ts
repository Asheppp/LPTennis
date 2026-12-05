'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { getDemoState, getServerDemoState, subscribeDemoState } from './state';
import type { DemoState } from './types';

/**
 * State demo terkini. Saat render di server/build dan saat hydration, nilainya state awal
 * (tanpa perubahan pengguna), lalu langsung diganti dengan isi localStorage di browser.
 */
export function useDemoState(): DemoState {
  return useSyncExternalStore(subscribeDemoState, getDemoState, getServerDemoState);
}

let nowValue: Date | null = null;
const nowListeners = new Set<() => void>();
let nowTimer: ReturnType<typeof setInterval> | null = null;

function tickNow() {
  nowValue = new Date();
  for (const listener of nowListeners) listener();
}

function subscribeNow(listener: () => void) {
  nowListeners.add(listener);
  if (!nowTimer) nowTimer = setInterval(tickNow, 30_000);
  return () => {
    nowListeners.delete(listener);
    if (nowListeners.size === 0 && nowTimer) {
      clearInterval(nowTimer);
      nowTimer = null;
    }
  };
}

function getNowSnapshot(): Date {
  if (!nowValue) nowValue = new Date();
  return nowValue;
}

function getServerNow(): Date | null {
  return null;
}

/**
 * Waktu sekarang di browser, diperbarui tiap 30 detik. Bernilai `null` saat build dan saat
 * hydration, supaya halaman statis tidak membawa tanggal build. Pakai untuk semua tampilan
 * yang bergantung pada tanggal/jam (slot kosong, hitung mundur, dst.).
 */
export function useClientNow(): Date | null {
  return useSyncExternalStore(subscribeNow, getNowSnapshot, getServerNow);
}

/**
 * Seperti `useClientNow()`, tetapi diperbarui tiap detik selama `enabled` (untuk hitung mundur
 * kunci slot 15 menit).
 */
export function useTickingNow(enabled: boolean, intervalMs = 1000): Date | null {
  const clientNow = useClientNow();
  const [tick, setTick] = useState<Date | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setTick(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs]);

  if (!clientNow) return null;
  return tick && tick.getTime() > clientNow.getTime() ? tick : clientNow;
}

/** Memaksa nilai `useClientNow()` diperbarui sekarang (misal setelah kunci slot habis). */
export function refreshClientNow(): void {
  tickNow();
}
