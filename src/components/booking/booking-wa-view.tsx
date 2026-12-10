'use client';

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { bukaWaAction, statusBookingAction } from '@/app/booking/actions';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { showToast } from '@/components/ui/toast';
import {
  bookingAktif,
  bookingLunas,
  formatRentangJam,
  LABEL_STATUS,
  pesanKonfirmasi,
  type BookingPublik,
  type StatusBookingWa,
} from '@/lib/booking-wa';
import { cn, formatRupiah } from '@/lib/format';
import { useTickingNow } from '@/lib/store/hooks';

const POLLING_MS = 30_000;

const berlanggananKosong = () => () => {};

/** Warna badge status (DESIGN-ADMIN bagian 4): latar 12% + teks gelap + titik. */
const GAYA_STATUS: Record<StatusBookingWa, { titik: string; latar: string }> = {
  menunggu_konfirmasi: { titik: 'bg-[#7F6BB8]', latar: 'bg-[#7F6BB8]/12' },
  menunggu_bayar: { titik: 'bg-status-wait', latar: 'bg-status-wait/15' },
  lunas: { titik: 'bg-status-paid', latar: 'bg-status-paid/12' },
  selesai: { titik: 'bg-success', latar: 'bg-success/12' },
  ditolak: { titik: 'bg-status-blocked', latar: 'bg-status-blocked/12' },
  batal: { titik: 'bg-status-blocked', latar: 'bg-status-blocked/12' },
  hangus: { titik: 'bg-status-blocked', latar: 'bg-status-blocked/12' },
};

function tanggalPanjang(tanggal: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${tanggal}T00:00:00Z`));
}

function jamWib(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));
}

function sisaWaktu(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const jam = Math.floor(total / 3600);
  const menit = Math.floor((total % 3600) / 60);
  const detik = total % 60;
  const dua = (n: number) => String(n).padStart(2, '0');
  return jam > 0 ? `${jam}:${dua(menit)}:${dua(detik)}` : `${dua(menit)}:${dua(detik)}`;
}

export function BadgeStatus({ status }: { status: StatusBookingWa }) {
  const gaya = GAYA_STATUS[status];
  return (
    <span
      className={cn(
        'rounded-pill text-ink inline-flex items-center gap-1.5 px-2.5 py-1 text-[13px] font-semibold',
        gaya.latar,
      )}
      data-testid="status-booking"
    >
      <span className={cn('h-2 w-2 rounded-full', gaya.titik)} aria-hidden="true" />
      {LABEL_STATUS[status]}
    </span>
  );
}

function IkonWhatsapp({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.86 9.86 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.85 9.85 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.23 8.23 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24a8.24 8.24 0 0 1 8.24 8.25c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23a7.47 7.47 0 0 1-1.38-1.71c-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.42h-.48a.92.92 0 0 0-.66.31c-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.29Z" />
    </svg>
  );
}

/**
 * Ringkasan dan status booking lewat WhatsApp (PRD F-20, F-17). Dipakai halaman konfirmasi
 * `/booking/[kode]` dan Cek pesanan. Status diperbarui otomatis tiap 30 detik.
 */
export function BookingWaView({
  bookingAwal,
  token,
  aksiTambahan,
}: {
  bookingAwal: BookingPublik;
  /** Token akses booking (dari link), untuk polling status dan link e-tiket. */
  token: string;
  /** Mis. tombol Batalkan di Cek pesanan. */
  aksiTambahan?: ReactNode;
}) {
  const [booking, setBooking] = useState(bookingAwal);
  // Data baru dari induk (mis. setelah dibatalkan di Cek pesanan) menggantikan state lokal.
  const [bookingDariInduk, setBookingDariInduk] = useState(bookingAwal);
  if (bookingAwal !== bookingDariInduk) {
    setBookingDariInduk(bookingAwal);
    setBooking(bookingAwal);
  }
  const origin = useSyncExternalStore(
    berlanggananKosong,
    () => window.location.origin,
    () => '',
  );
  const aktif = bookingAktif(booking.status);
  const now = useTickingNow(aktif);

  // Status ikut berubah otomatis selama booking masih menunggu.
  useEffect(() => {
    if (!aktif) return;
    const id = setInterval(async () => {
      const hasil = await statusBookingAction(booking.kode, token);
      if (hasil.ok) setBooking(hasil.booking);
    }, POLLING_MS);
    return () => clearInterval(id);
  }, [aktif, booking.kode, token]);

  const { pesan, link } = useMemo(
    () => pesanKonfirmasi(booking, origin || 'https://lptennis.example'),
    [booking, origin],
  );

  useEffect(() => {
    if (aktif && !booking.waTujuan) {
      console.error('[booking-wa] Nomor WhatsApp admin belum diatur di settings.wa_admin.');
    }
  }, [aktif, booking.waTujuan]);

  const sisaMs =
    booking.ditahanSampai && now ? new Date(booking.ditahanSampai).getTime() - now.getTime() : null;
  const tiketHref = `/tiket/${booking.kode}?t=${encodeURIComponent(token)}`;

  async function salinPesan() {
    try {
      await navigator.clipboard.writeText(pesan);
      showToast('Pesan disalin. Tempel di WhatsApp ke admin.', 'success');
    } catch {
      showToast(
        'Tidak bisa menyalin otomatis. Pilih dan salin teks pesan secara manual.',
        'danger',
      );
    }
  }

  const judul =
    booking.status === 'menunggu_konfirmasi'
      ? 'Booking diajukan, tinggal konfirmasi lewat WhatsApp'
      : booking.status === 'menunggu_bayar'
        ? booking.bayarDiTempat
          ? 'Admin sudah konfirmasi, bayar tunai saat datang'
          : 'Admin sudah konfirmasi, cek WhatsApp untuk cara bayar'
        : bookingLunas(booking.status)
          ? 'Booking lunas, e-tiket siap'
          : booking.status === 'ditolak'
            ? 'Booking tidak bisa diproses'
            : booking.status === 'batal'
              ? 'Booking dibatalkan'
              : 'Booking melewati batas waktu';

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <BadgeStatus status={booking.status} />
        <h1 className="font-display text-ink mt-3 text-[26px] leading-tight font-extrabold sm:text-[30px]">
          {judul}
        </h1>
        {aktif && sisaMs !== null ? (
          <p className="text-muted mt-2 text-[15px]">
            {booking.status === 'menunggu_konfirmasi'
              ? 'Batas konfirmasi'
              : booking.bayarDiTempat
                ? 'Bayar tunai ke pengelola saat datang. Jam ditahan sampai'
                : 'Batas bayar'}
            : <span className="text-ink font-semibold">{jamWib(booking.ditahanSampai!)} WIB</span>
            {' · '}sisa{' '}
            <span
              className="text-ink font-display font-bold tabular-nums"
              data-testid="hitung-mundur"
            >
              {sisaWaktu(sisaMs)}
            </span>
          </p>
        ) : null}
        {!aktif && booking.alasanBatal ? (
          <p className="text-muted mt-2 text-[15px]">Keterangan: {booking.alasanBatal}</p>
        ) : null}
      </div>

      <Card className="p-5 sm:p-6">
        <dl className="grid gap-x-6 gap-y-2.5 text-[14px] sm:grid-cols-2">
          <div>
            <dt className="text-muted">Kode booking</dt>
            <dd
              className="font-display text-ink text-[20px] font-extrabold tracking-wide"
              data-testid="kode-booking"
            >
              {booking.kode}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Venue</dt>
            <dd className="text-ink font-semibold">
              {booking.venue.nama}
              <span className="text-muted block text-[13px] font-normal">
                {booking.venue.kecamatan}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-muted">Lapangan</dt>
            <dd className="text-ink font-semibold">{booking.lapangan.nama}</dd>
          </div>
          <div>
            <dt className="text-muted">Tanggal</dt>
            <dd className="text-ink font-semibold">{tanggalPanjang(booking.tanggal)}</dd>
          </div>
          <div>
            <dt className="text-muted">Jam</dt>
            <dd className="text-ink font-semibold">
              {formatRentangJam(booking.jamMulai, booking.durasiJam)} ({booking.durasiJam} jam)
            </dd>
          </div>
          <div>
            <dt className="text-muted">Tambahan</dt>
            <dd className="text-ink font-semibold">
              {booking.tambahan.length > 0
                ? booking.tambahan.map((t) => `${t.nama} ×${t.qty}`).join(', ')
                : '-'}
            </dd>
          </div>
          <div className="border-border border-t pt-2.5 sm:col-span-2">
            <dt className="text-muted">Perkiraan total</dt>
            <dd className="font-display text-ink text-[22px] font-extrabold">
              {formatRupiah(booking.total)}
              <span className="text-muted ml-2 font-sans text-[12px] font-normal">
                harga final dikonfirmasi admin
              </span>
            </dd>
          </div>
        </dl>
      </Card>

      {booking.status === 'menunggu_konfirmasi' ? (
        <Card className="space-y-4 p-5 sm:p-6">
          {link ? (
            <>
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void bukaWaAction(booking.kode, token)}
                className="rounded-control inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 bg-[#1F7A4D] px-5 text-[17px] font-bold text-white transition-[background-color,transform] duration-[120ms] hover:bg-[#19663F] active:scale-[0.98]"
                data-testid="tombol-wa"
              >
                <IkonWhatsapp className="h-6 w-6" />
                Kirim konfirmasi via WhatsApp
              </a>
              <button
                type="button"
                onClick={() => void salinPesan()}
                className={buttonVariants({ variant: 'secondary', className: 'w-full' })}
              >
                Salin pesan
              </button>
            </>
          ) : (
            <p
              role="alert"
              className="rounded-control border-danger-border bg-danger-bg text-danger border px-3.5 py-3 text-[14px] font-medium"
            >
              Nomor admin belum diatur, jadi tombol WhatsApp belum bisa dipakai. Simpan kode booking
              ini dan coba lagi nanti lewat Cek pesanan.
            </p>
          )}
          <ol className="text-ink list-decimal space-y-1.5 pl-5 text-[14px] leading-relaxed">
            <li>Tekan tombol hijau, lalu kirim pesan yang sudah terisi di WhatsApp.</li>
            <li>Admin membalas: jam tersedia atau tidak, total harga, dan cara bayar.</li>
            <li>
              Setelah kamu bayar dan admin menandai lunas, link e-tiket dikirim lewat WhatsApp.
            </li>
          </ol>
          <p className="text-muted text-[13px]">
            Jam ditahan sampai batas waktu di atas. Kalau tidak dikonfirmasi, booking otomatis
            hangus dan jamnya dilepas.
          </p>
        </Card>
      ) : null}

      {booking.status === 'menunggu_bayar' ? (
        <Card className="space-y-2 p-5 sm:p-6">
          <p className="text-ink text-[15px] leading-relaxed">
            Admin sudah mengonfirmasi jamnya. Cek WhatsApp untuk cara bayar, lalu kirim bukti bayar
            di chat yang sama. Setelah admin menandai lunas, e-tiket akan muncul di sini.
          </p>
          {link ? (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[14px] font-semibold text-blue-600 underline underline-offset-2"
            >
              Buka chat WhatsApp dengan admin
            </a>
          ) : null}
        </Card>
      ) : null}

      {bookingLunas(booking.status) ? (
        <Link
          href={tiketHref}
          className={buttonVariants({ variant: 'primary', className: 'w-full' })}
        >
          Lihat e-tiket
        </Link>
      ) : null}

      {!aktif && !bookingLunas(booking.status) ? (
        <Link
          href={`/venue/${booking.venue.slug}`}
          className={buttonVariants({ variant: 'primary', className: 'w-full' })}
        >
          Booking ulang di {booking.venue.nama}
        </Link>
      ) : null}

      {aksiTambahan}
    </div>
  );
}
