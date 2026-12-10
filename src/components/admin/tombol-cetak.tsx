'use client';

import { Button } from '@/components/ui/button';

/** Membuka dialog cetak browser; pilih "Simpan sebagai PDF" untuk mengunduh laporan. */
export function TombolCetak() {
  return (
    <Button onClick={() => window.print()} className="min-h-[40px] pointer-coarse:min-h-[44px]">
      Unduh PDF / Cetak
    </Button>
  );
}
