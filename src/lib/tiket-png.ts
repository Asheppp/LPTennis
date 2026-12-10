import QRCode from 'qrcode';
import {
  LABEL_STATUS,
  formatRentangJam,
  formatTanggalPanjang,
  type BookingPublik,
} from '@/lib/booking-wa';
import { formatRupiah } from '@/lib/format';

const SCALE = 2;
const LEBAR_KANVAS = 480;
const PADDING_LUAR = 24;
const LEBAR_KARTU = LEBAR_KANVAS - PADDING_LUAR * 2; // 432 px
const PADDING_KARTU = 24;
const LEBAR_DETAIL_NILAI = 264;
const LEBAR_ATURAN = 364;
const UKURAN_QR = 184;

const WARNA = {
  bg: '#f4f7fb',
  surface: '#ffffff',
  navy: '#0b2545',
  ink: '#0f1b2d',
  muted: '#4a5a70',
  border: '#dfe6ef',
  successBg: '#dcfce7',
  successText: '#166534',
} as const;

const FONT_SANS = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

/** Menyusun pasangan label dan nilai detail e-tiket secara konsisten di layar, cetak, dan PNG. */
export function barisDetailTiket(booking: BookingPublik): Array<[string, string]> {
  return [
    ['Nama', booking.pemesan.nama ?? '-'],
    ['Venue', `${booking.venue.nama}, ${booking.venue.kecamatan}`],
    ['Alamat', booking.venue.alamat],
    ['Lapangan', booking.lapangan.nama],
    ['Tanggal', formatTanggalPanjang(booking.tanggal)],
    [
      'Jam',
      `${formatRentangJam(booking.jamMulai, booking.durasiJam)} WIB (${booking.durasiJam} jam)`,
    ],
    [
      'Tambahan',
      booking.tambahan.length > 0
        ? booking.tambahan.map((t) => `${t.nama} ×${t.qty}`).join(', ')
        : '-',
    ],
    ['Total', formatRupiah(booking.total)],
  ];
}

/** Nama berkas aman untuk unduhan e-tiket PNG maupun PDF. */
export function namaBerkasTiket(kode: string, ekstensi: 'png' | 'pdf' = 'png'): string {
  const kodeBersih = kode.trim().replace(/[^A-Za-z0-9-_]/g, '') || 'booking';
  return `e-tiket-${kodeBersih}.${ekstensi}`;
}

/** Membungkus teks ke beberapa baris agar tidak melebihi `lebarMaks`, termasuk kata tunggal panjang. */
export function bungkusTeks(
  teks: string,
  lebarMaks: number,
  ukurLebar: (potongan: string) => number,
): string[] {
  const bersih = teks.trim().replace(/\s+/g, ' ');
  if (!bersih) return [''];

  const baris: string[] = [];
  let aktif = '';

  const pecahKataPanjang = (kata: string): string[] => {
    const bagian: string[] = [];
    let potongan = '';
    for (const karakter of kata) {
      const calon = potongan + karakter;
      if (potongan && ukurLebar(calon) > lebarMaks) {
        bagian.push(potongan);
        potongan = karakter;
      } else {
        potongan = calon;
      }
    }
    if (potongan) bagian.push(potongan);
    return bagian;
  };

  for (const kata of bersih.split(' ')) {
    const calon = aktif ? `${aktif} ${kata}` : kata;
    if (ukurLebar(calon) <= lebarMaks) {
      aktif = calon;
      continue;
    }

    if (aktif) {
      baris.push(aktif);
      aktif = '';
    }

    if (ukurLebar(kata) <= lebarMaks) {
      aktif = kata;
    } else {
      const pecahan = pecahKataPanjang(kata);
      baris.push(...pecahan.slice(0, -1));
      aktif = pecahan[pecahahanTerakhir(pecahan)] ?? '';
    }
  }

  if (aktif) baris.push(aktif);
  return baris;
}

function pecahahanTerakhir(items: string[]): number {
  return items.length - 1;
}

function gambarKotakBundar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  hanyaAtas = false,
) {
  const rb = hanyaAtas ? 0 : r;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - rb);
  if (rb > 0) {
    ctx.arcTo(x + w, y + h, x + w - rb, y + h, rb);
  } else {
    ctx.lineTo(x + w, y + h);
  }
  ctx.lineTo(x + rb, y + h);
  if (rb > 0) {
    ctx.arcTo(x, y + h, x, y + h - rb, rb);
  } else {
    ctx.lineTo(x, y + h);
  }
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/** Merender e-tiket lengkap (kode, QR, detail booking, aturan venue) ke elemen `<canvas>` 2× retina. */
export async function buatCanvasTiket(booking: BookingPublik): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Konteks canvas tidak tersedia.');

  // Ukur teks terlebih dahulu agar tinggi kanvas selalu pas tanpa pernah terpotong.
  const barisDetail = barisDetailTiket(booking).map(([label, nilai]) => {
    ctx.font = `600 13px ${FONT_SANS}`;
    return {
      label,
      baris: bungkusTeks(nilai, LEBAR_DETAIL_NILAI, (s) => ctx.measureText(s).width),
    };
  });

  ctx.font = `400 13px ${FONT_SANS}`;
  const aturanTerbungkus = booking.venue.aturan.map((a) =>
    bungkusTeks(a, LEBAR_ATURAN, (s) => ctx.measureText(s).width),
  );

  const tinggiHeaderKartu = 52;
  const tinggiBlokKode = 24 + 18 + 38 + 16 + UKURAN_QR + 14 + 20 + 20; // padding + label + kode + QR + caption + gap
  const tinggiBarisDetail = barisDetail.reduce(
    (acc, item) => acc + item.baris.length * 18 + 8,
    0,
  );
  const tinggiKartuUtama = tinggiHeaderKartu + tinggiBlokKode + 18 + tinggiBarisDetail + 16;

  const adaAturan = aturanTerbungkus.length > 0;
  const tinggiIsiAturan = aturanTerbungkus.reduce(
    (acc, b) => acc + b.length * 18 + 6,
    0,
  );
  const tinggiKartuAturan = adaAturan ? 20 + 24 + 10 + tinggiIsiAturan + 14 : 0;

  const tinggiFooter = 36;
  const tinggiTotal =
    PADDING_LUAR +
    tinggiKartuUtama +
    (adaAturan ? 16 + tinggiKartuAturan : 0) +
    16 +
    tinggiFooter +
    PADDING_LUAR;

  canvas.width = LEBAR_KANVAS * SCALE;
  canvas.height = tinggiTotal * SCALE;
  ctx.scale(SCALE, SCALE);

  // Latar belakang
  ctx.fillStyle = WARNA.bg;
  ctx.fillRect(0, 0, LEBAR_KANVAS, tinggiTotal);

  const xKartu = PADDING_LUAR;
  let y = PADDING_LUAR;

  // Kartu utama e-tiket
  gambarKotakBundar(ctx, xKartu, y, LEBAR_KARTU, tinggiKartuUtama, 16);
  ctx.fillStyle = WARNA.surface;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = WARNA.border;
  ctx.stroke();

  // Header navy di bagian atas kartu
  gambarKotakBundar(ctx, xKartu, y, LEBAR_KARTU, tinggiHeaderKartu, 16, true);
  ctx.fillStyle = WARNA.navy;
  ctx.fill();

  ctx.fillStyle = WARNA.surface;
  ctx.font = `700 16px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('LP Tennis · E-tiket', xKartu + PADDING_KARTU, y + tinggiHeaderKartu / 2);

  // Badge status
  const labelStatus = LABEL_STATUS[booking.status];
  ctx.font = `700 12px ${FONT_SANS}`;
  const lebarStatus = Math.ceil(ctx.measureText(labelStatus).width) + 20;
  const xPill = xKartu + LEBAR_KARTU - PADDING_KARTU - lebarStatus;
  const yPill = y + (tinggiHeaderKartu - 26) / 2;
  gambarKotakBundar(ctx, xPill, yPill, lebarStatus, 26, 13);
  ctx.fillStyle = WARNA.successBg;
  ctx.fill();
  ctx.fillStyle = WARNA.successText;
  ctx.textAlign = 'center';
  ctx.fillText(labelStatus, xPill + lebarStatus / 2, yPill + 13);

  y += tinggiHeaderKartu + 24;

  // Kode booking
  ctx.fillStyle = WARNA.muted;
  ctx.font = `600 12px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('KODE BOOKING', LEBAR_KANVAS / 2, y);
  y += 18;

  ctx.fillStyle = WARNA.ink;
  ctx.font = `800 28px ${FONT_SANS}`;
  ctx.fillText(booking.kode, LEBAR_KANVAS / 2, y);
  y += 38 + 16;

  // Render QR pada canvas terpisah agar tajam di resolusi 2×
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, booking.kode, {
    width: UKURAN_QR * SCALE,
    margin: 1,
    errorCorrectionLevel: 'M',
  });
  ctx.drawImage(qrCanvas, (LEBAR_KANVAS - UKURAN_QR) / 2, y, UKURAN_QR, UKURAN_QR);
  y += UKURAN_QR + 14;

  ctx.fillStyle = WARNA.muted;
  ctx.font = `400 12px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Tunjukkan QR ini ke pengelola saat datang untuk check-in.', LEBAR_KANVAS / 2, y);
  y += 20 + 20;

  // Garis pemisah
  ctx.strokeStyle = WARNA.border;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(xKartu + PADDING_KARTU, y);
  ctx.lineTo(xKartu + LEBAR_KARTU - PADDING_KARTU, y);
  ctx.stroke();
  y += 18;

  // Daftar detail booking (label kiri, nilai kanan rata kanan)
  for (const item of barisDetail) {
    ctx.fillStyle = WARNA.muted;
    ctx.font = `400 13px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(item.label, xKartu + PADDING_KARTU, y);

    ctx.fillStyle = WARNA.ink;
    ctx.font = `600 13px ${FONT_SANS}`;
    ctx.textAlign = 'right';
    item.baris.forEach((line, idx) => {
      ctx.fillText(line, xKartu + LEBAR_KARTU - PADDING_KARTU, y + idx * 18);
    });
    y += item.baris.length * 18 + 8;
  }

  y = PADDING_LUAR + tinggiKartuUtama;

  // Kartu kedua: Aturan venue
  if (adaAturan) {
    y += 16;
    gambarKotakBundar(ctx, xKartu, y, LEBAR_KARTU, tinggiKartuAturan, 16);
    ctx.fillStyle = WARNA.surface;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = WARNA.border;
    ctx.stroke();

    let yAturan = y + 20;
    ctx.fillStyle = WARNA.ink;
    ctx.font = `700 15px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText('Aturan venue', xKartu + PADDING_KARTU, yAturan);
    yAturan += 24 + 10;

    ctx.fillStyle = WARNA.ink;
    ctx.font = `400 13px ${FONT_SANS}`;
    for (const barisPoin of aturanTerbungkus) {
      ctx.fillText('•', xKartu + PADDING_KARTU, yAturan);
      barisPoin.forEach((line, idx) => {
        ctx.fillText(line, xKartu + PADDING_KARTU + 16, yAturan + idx * 18);
      });
      yAturan += barisPoin.length * 18 + 6;
    }

    y += tinggiKartuAturan;
  }

  // Catatan kaki
  y += 16;
  ctx.fillStyle = WARNA.muted;
  ctx.font = `500 12px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Simpan e-tiket ini untuk check-in · Zona waktu WIB', LEBAR_KANVAS / 2, y + 6);

  return canvas;
}

/** Membuat gambar PNG e-tiket dan langsung memicu unduhan di browser. */
export async function unduhTiketPng(booking: BookingPublik): Promise<void> {
  const canvas = await buatCanvasTiket(booking);
  const namaBerkas = namaBerkasTiket(booking.kode, 'png');

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((hasil) => resolve(hasil), 'image/png'),
  );

  const link = document.createElement('a');
  link.download = namaBerkas;

  if (blob) {
    const objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return;
  }

  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}
