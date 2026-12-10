/**
 * Fungsi murni untuk booking lewat WhatsApp (PRD v0.5 §1.3). Dipakai di browser dan server,
 * dan diuji di `src/lib/__tests__/booking-wa.test.ts`.
 */
import { formatJam } from '@/lib/format';

export const DURASI_MAKS = 4;

/** Sama dengan `private.normalisasi_wa` di database: 0812…, +62 812…, 62812…, 812… → 62812…. */
export function normalisasiWa(input: string | null | undefined): string | null {
  let digits = String(input ?? '').replace(/[^0-9]/g, '');
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  return /^62[0-9]{8,13}$/.test(digits) ? digits : null;
}

/** Jam selesai (eksklusif): mulai 19, durasi 2 → 21. */
export function jamSelesai(jamMulai: number, durasi: number): number {
  return jamMulai + durasi;
}

/** "19.00 – 21.00". */
export function formatRentangJam(jamMulai: number, durasi: number): string {
  return `${formatJam(jamMulai)} – ${formatJam(jamSelesai(jamMulai, durasi))}`;
}

export interface SlotJam {
  hour: number;
  /** 'booked' berarti tidak bisa dipilih (terisi, ditahan, diblokir, atau sudah lewat). */
  status: 'empty' | 'prime' | 'booked';
}

export interface PilihanDurasi {
  durasi: number;
  boleh: boolean;
  /** Alasan bila tidak boleh, untuk keterangan di tombol. */
  alasan: string | null;
}

/**
 * Durasi 1–4 jam dari jam mulai tertentu. Durasi tidak boleh melewati jam tutup atau menabrak
 * jam yang sudah terisi (PRD F-06).
 */
export function pilihanDurasi(
  slots: SlotJam[],
  jamMulai: number | null,
  jamTutup: number | null,
): PilihanDurasi[] {
  const byHour = new Map(slots.map((s) => [s.hour, s]));
  return Array.from({ length: DURASI_MAKS }, (_, i) => {
    const durasi = i + 1;
    if (jamMulai === null || jamTutup === null) {
      return { durasi, boleh: false, alasan: 'Pilih jam mulai dulu' };
    }
    if (jamMulai + durasi > jamTutup) {
      return { durasi, boleh: false, alasan: `Lewat jam tutup ${formatJam(jamTutup)}` };
    }
    for (let jam = jamMulai; jam < jamMulai + durasi; jam++) {
      const slot = byHour.get(jam);
      if (!slot || slot.status === 'booked') {
        return { durasi, boleh: false, alasan: `Jam ${formatJam(jam)} sudah terisi` };
      }
    }
    return { durasi, boleh: true, alasan: null };
  });
}

/** Durasi terpanjang yang masih boleh, tidak melebihi pilihan sebelumnya (minimal 1). */
export function sesuaikanDurasi(pilihan: PilihanDurasi[], durasiSekarang: number): number {
  const boleh = pilihan.filter((p) => p.boleh && p.durasi <= durasiSekarang);
  return boleh.length > 0 ? boleh[boleh.length - 1]!.durasi : 1;
}

/** Nilai variabel template, mis. { kode: 'LPT-7K3Q9', nama: 'Raka' }. */
export type VariabelTemplate = Record<string, string>;

const POLA_VARIABEL = /\{([a-z_]+)\}/g;

/** Mengganti {nama_variabel}; variabel yang tidak dikenal dibiarkan apa adanya. */
export function isiTemplate(template: string, variabel: VariabelTemplate): string {
  return template.replace(POLA_VARIABEL, (utuh, nama: string) =>
    Object.prototype.hasOwnProperty.call(variabel, nama) ? variabel[nama]! : utuh,
  );
}

/** Variabel di template yang tidak ada di daftar yang dikenal (untuk editor admin nanti). */
export function variabelTakDikenal(template: string, dikenal: readonly string[]): string[] {
  const hasil = new Set<string>();
  for (const cocok of template.matchAll(POLA_VARIABEL)) {
    if (!dikenal.includes(cocok[1]!)) hasil.add(cocok[1]!);
  }
  return [...hasil];
}

/** Link Click to Chat: https://wa.me/62812…?text=… */
export function tautanWa(nomor: string, pesan: string): string {
  const tujuan = normalisasiWa(nomor);
  if (!tujuan) throw new Error('Nomor WhatsApp tujuan tidak valid.');
  return `https://wa.me/${tujuan}?text=${encodeURIComponent(pesan)}`;
}

/** Template bawaan bila pengaturan kosong (sama dengan isi awal tabel settings). */
export const TEMPLATE_KONFIRMASI_BAWAAN = `Halo Admin LP Tennis, saya mau konfirmasi booking:

Kode booking : {kode}
Nama         : {nama}
Venue        : {venue}
Lapangan     : {lapangan}
Tanggal      : {tanggal}
Jam          : {jam} ({durasi} jam)
Tambahan     : {tambahan}
Total        : {total}

Cek pesanan: {link_cek}

Mohon info ketersediaan dan cara pembayarannya. Terima kasih.`;

/** Status booking di database (PRD v0.5 §1.3). */
export type StatusBookingWa =
  'menunggu_konfirmasi' | 'menunggu_bayar' | 'lunas' | 'selesai' | 'ditolak' | 'batal' | 'hangus';

/** Data booking untuk halaman konfirmasi, cek pesanan, dan e-tiket (RPC get_booking_public). */
export interface BookingPublik {
  kode: string;
  aksesToken: string;
  status: StatusBookingWa;
  tanggal: string;
  jamMulai: number;
  durasiJam: number;
  total: number;
  ditahanSampai: string | null;
  /** Dikonfirmasi dengan bayar tunai ke pengelola saat datang. */
  bayarDiTempat: boolean;
  waDibukaPada: string | null;
  dibuatPada: string;
  checkInPada: string | null;
  alasanBatal: string | null;
  venue: { nama: string; slug: string; alamat: string; kecamatan: string; aturan: string[] };
  lapangan: { nama: string; permukaan: string | null; indoor: boolean };
  tambahan: Array<{ nama: string; qty: number; hargaSatuan: number }>;
  pemesan: { nama: string | null; noWaSamaran: string | null };
  /** Nomor WA tujuan konfirmasi (WA booking venue terverifikasi atau WA admin); null bila belum diatur. */
  waTujuan: string | null;
  templateKonfirmasi: string | null;
}

export const LABEL_STATUS: Record<StatusBookingWa, string> = {
  menunggu_konfirmasi: 'Menunggu konfirmasi',
  menunggu_bayar: 'Menunggu pembayaran',
  lunas: 'Lunas',
  selesai: 'Selesai',
  ditolak: 'Ditolak',
  batal: 'Dibatalkan',
  hangus: 'Hangus',
};

export function bookingAktif(status: StatusBookingWa): boolean {
  return status === 'menunggu_konfirmasi' || status === 'menunggu_bayar';
}

export function bookingLunas(status: StatusBookingWa): boolean {
  return status === 'lunas' || status === 'selesai';
}

function rupiah(n: number): string {
  return `Rp ${new Intl.NumberFormat('id-ID').format(n)}`;
}

export function formatTanggalPanjang(tanggal: string): string {
  // tanggal "YYYY-MM-DD" (WIB); diformat di UTC supaya tidak bergeser hari.
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${tanggal}T00:00:00Z`));
}

/** Variabel untuk template pesan pemain → admin. `origin` mis. https://lptennis.example. */
export function variabelKonfirmasi(b: BookingPublik, origin: string): VariabelTemplate {
  const tambahan =
    b.tambahan.length > 0 ? b.tambahan.map((t) => `${t.nama} x${t.qty}`).join(', ') : '-';
  return {
    kode: b.kode,
    nama: b.pemesan.nama ?? '-',
    venue: b.venue.nama,
    lapangan: b.lapangan.nama,
    tanggal: formatTanggalPanjang(b.tanggal),
    jam: formatRentangJam(b.jamMulai, b.durasiJam),
    durasi: String(b.durasiJam),
    tambahan,
    total: rupiah(b.total),
    link_cek: `${origin}/cek-pesanan?kode=${encodeURIComponent(b.kode)}`,
  };
}

/** Pesan konfirmasi siap kirim dan link wa.me-nya (null bila nomor tujuan belum diatur). */
export function pesanKonfirmasi(
  b: BookingPublik,
  origin: string,
): { pesan: string; link: string | null } {
  const pesan = isiTemplate(
    b.templateKonfirmasi?.trim() ? b.templateKonfirmasi : TEMPLATE_KONFIRMASI_BAWAAN,
    variabelKonfirmasi(b, origin),
  );
  const link = b.waTujuan && normalisasiWa(b.waTujuan) ? tautanWa(b.waTujuan, pesan) : null;
  return { pesan, link };
}
