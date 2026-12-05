'use client';

import { InfoIcon } from '@/components/ui/icons';
import { dismissPrototypeBanner } from '@/lib/store/banner';

/**
 * Banner kejujuran data (PRD §1.1). Status "sudah ditutup" disimpan di localStorage; skrip
 * kecil di <head> (lihat `PROTOTYPE_BANNER_SCRIPT`) menyembunyikannya sebelum halaman tampil,
 * jadi tidak berkedip dan tidak menggeser tata letak.
 */
export function PrototypeBanner() {
  return (
    <div
      role="region"
      aria-label="Pemberitahuan prototipe"
      className="lp-proto-banner border-border text-ink border-b bg-sky-100"
    >
      <div className="lp-container flex min-h-[40px] items-center justify-between gap-3 py-1.5 text-[13px]">
        <p className="flex items-center gap-2 font-medium">
          <InfoIcon className="h-4 w-4 shrink-0 text-blue-600" />
          <span>
            <span className="font-bold">Prototipe tugas</span> · harga, jadwal, dan foto adalah data
            contoh
          </span>
        </p>
        <button
          type="button"
          onClick={dismissPrototypeBanner}
          aria-label="Tutup pemberitahuan prototipe"
          className="rounded-control hover:bg-surface/70 inline-flex min-h-[36px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center text-[18px] leading-none"
        >
          ×
        </button>
      </div>
    </div>
  );
}
