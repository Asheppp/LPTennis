'use client';

import { useSyncExternalStore } from 'react';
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

/** Memaksa nilai `useClientNow()` diperbarui sekarang (misal setelah kunci slot habis). */
export function refreshClientNow(): void {
  tickNow();
}
