/**
 * Isi pesan notifikasi (e-tiket, kode verifikasi). Murni tanpa I/O supaya mudah diuji dan bisa
 * dipakai ulang oleh penyedia email / WhatsApp sungguhan nanti.
 */

export type Saluran = 'email' | 'whatsapp';

export interface Pesan {
  saluran: Saluran;
  /** Alamat email atau nomor WA format 62…. */
  tujuan: string;
  judul: string;
  isi: string;
}

export interface DataETiket {
  kode: string;
  nama: string;
  venue: string;
  lapangan: string;
  tanggalLabel: string;
  jamLabel: string;
  total: string;
  tautan: string;
}

export function pesanETiket(saluran: Saluran, tujuan: string, d: DataETiket): Pesan {
  return {
    saluran,
    tujuan,
    judul: `E-tiket ${d.kode} · ${d.venue}`,
    isi: [
      `Halo ${d.nama},`,
      '',
      `Booking ${d.kode} sudah lunas. Tunjukkan e-tiket ini saat datang ke venue.`,
      '',
      `Venue: ${d.venue}`,
      `Lapangan: ${d.lapangan}`,
      `Jadwal: ${d.tanggalLabel}, ${d.jamLabel} WIB`,
      `Total: ${d.total}`,
      '',
      `Buka e-tiket: ${d.tautan}`,
      '',
      'LP Tennis',
    ].join('\n'),
  };
}

export function pesanKodeWa(tujuan: string, kode: string): Pesan {
  return {
    saluran: 'whatsapp',
    tujuan,
    judul: 'Kode verifikasi LP Tennis',
    isi: `Kode verifikasi LP Tennis: ${kode}. Berlaku 10 menit. Jangan bagikan kode ini ke siapa pun.`,
  };
}

/** Samarkan alamat untuk ditampilkan: "an***@contoh.com", "62812****7890". */
export function samarkanTujuan(saluran: Saluran, tujuan: string): string {
  if (saluran === 'email') {
    const [nama = '', domain = ''] = tujuan.split('@');
    return `${nama.slice(0, 2)}***@${domain}`;
  }
  return tujuan.length > 8 ? `${tujuan.slice(0, 5)}****${tujuan.slice(-4)}` : '****';
}
