import 'server-only';
import { samarkanTujuan, type Pesan, type Saluran } from './pesan';

export interface HasilKirim {
  /** true bila pesan benar-benar keluar ke penyedia. Saat ini selalu false (simulasi). */
  terkirim: boolean;
  simulasi: boolean;
  /** Tujuan yang sudah disamarkan, aman ditampilkan. */
  tujuan: string;
}

/**
 * Antarmuka pengirim notifikasi. Penyedia sungguhan (SMTP / layanan email, WhatsApp Business
 * API) cukup mengimplementasikan `kirim` lalu didaftarkan di `ambilNotifier`.
 */
export interface Notifier {
  readonly saluran: Saluran;
  kirim(pesan: Pesan): Promise<HasilKirim>;
}

/** Simulasi (CLAUDE.md aturan 5): pesan tidak dikirim, hanya dicatat di log server. */
class NotifierSimulasi implements Notifier {
  constructor(readonly saluran: Saluran) {}

  async kirim(pesan: Pesan): Promise<HasilKirim> {
    const tujuan = samarkanTujuan(pesan.saluran, pesan.tujuan);
    if (process.env.NODE_ENV !== 'test') {
      console.info(`[notifikasi:simulasi] ${pesan.saluran} → ${tujuan}: ${pesan.judul}`);
    }
    return { terkirim: false, simulasi: true, tujuan };
  }
}

export function ambilNotifier(saluran: Saluran): Notifier {
  return new NotifierSimulasi(saluran);
}
