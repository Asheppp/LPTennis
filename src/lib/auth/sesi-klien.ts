'use client';

import { useEffect, useSyncExternalStore } from 'react';

export interface SesiKlien {
  nama: string;
  peran: 'pemain' | 'mitra' | 'admin' | 'pemantau';
  /** Diisi untuk akun pemain aktif agar form booking bisa terisi otomatis (PRD F-12). */
  autofill?: { nama: string; email: string; noWa: string | null } | null;
}

/** `undefined` = belum dimuat, `null` = belum masuk. */
let sesi: SesiKlien | null | undefined;
const pendengar = new Set<() => void>();
let permintaan: Promise<void> | null = null;

function kabari() {
  for (const dengar of pendengar) dengar();
}

/** Muat ulang status sesi dari server (`/api/sesi`). Dipanggil setelah masuk atau keluar. */
export function muatSesi(paksa = false): Promise<void> {
  if (!paksa && sesi !== undefined) return Promise.resolve();
  if (permintaan) return permintaan;
  permintaan = fetch('/api/sesi', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : { user: null }))
    .then((data: { user?: SesiKlien | null }) => {
      sesi = data.user ?? null;
    })
    .catch(() => {
      sesi = null;
    })
    .finally(() => {
      permintaan = null;
      kabari();
    });
  return permintaan;
}

function berlangganan(dengar: () => void) {
  pendengar.add(dengar);
  return () => pendengar.delete(dengar);
}

/**
 * Status akun untuk header dan halaman klien. Nilai awal `undefined` (belum dimuat) supaya
 * halaman statis tidak membawa status sesi dari build; lalu diambil sekali dari server.
 */
export function useSesi(): { user: SesiKlien | null | undefined; memuat: boolean } {
  const user = useSyncExternalStore(
    berlangganan,
    () => sesi,
    () => undefined,
  );
  useEffect(() => {
    void muatSesi();
  }, []);
  return { user, memuat: user === undefined };
}
