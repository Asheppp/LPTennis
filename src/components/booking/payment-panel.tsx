'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QrImage } from '@/components/booking/qr-image';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ClockIcon, InfoIcon } from '@/components/ui/icons';
import { runAction, showToast } from '@/components/ui/toast';
import { cn, formatJam, formatRupiah } from '@/lib/format';
import { findBooking, venueHref } from '@/lib/store';
import {
  cancelPendingBooking,
  describeBooking,
  payBooking,
  type OnlinePaymentMethod,
} from '@/lib/store/booking';
import { hashString } from '@/lib/store/hash';
import { refreshClientNow, useDemoState, useTickingNow } from '@/lib/store/hooks';
import { formatWibDateLabel } from '@/lib/timezone';
import { errorMessage } from '@/lib/store/errors';

const METHODS: Array<{ id: OnlinePaymentMethod; label: string; desc: string }> = [
  { id: 'qris', label: 'QRIS', desc: 'Scan dari aplikasi bank atau e-wallet' },
  { id: 'ewallet', label: 'E-Wallet', desc: 'GoPay, OVO, DANA, ShopeePay' },
  { id: 'va', label: 'Virtual Account', desc: 'BCA, BNI, BRI, Mandiri' },
];

const EWALLETS = ['GoPay', 'OVO', 'DANA', 'ShopeePay'];
const BANKS = ['BCA', 'BNI', 'BRI', 'Mandiri'];

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Nomor VA contoh yang tetap sama untuk satu kode booking. */
function dummyVaNumber(kode: string, bank: string): string {
  const digits = String(hashString(`${bank}|${kode}`))
    .padStart(10, '0')
    .slice(0, 10);
  return `8808 ${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8)}`;
}

export function PaymentPanel({ kode }: { kode: string }) {
  const router = useRouter();
  const state = useDemoState();
  const now = useTickingNow(true);
  const [metodeOverride, setMetodeOverride] = useState<OnlinePaymentMethod | null>(null);
  const [ewallet, setEwallet] = useState(EWALLETS[0]!);
  const [bank, setBank] = useState(BANKS[0]!);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  const view = useMemo(() => {
    if (!now) return null;
    const booking = findBooking(state, kode, now);
    return booking ? describeBooking(state, booking, now) : null;
  }, [state, kode, now]);

  const status = view?.status;

  useEffect(() => {
    if (status === 'lunas' || status === 'selesai') {
      router.replace(`/tiket?kode=${encodeURIComponent(kode)}`);
    }
  }, [status, kode, router]);

  // Kunci habis: segarkan jam bersama supaya jadwal di halaman lain ikut melepas slot.
  useEffect(() => {
    if (status === 'batal') refreshClientNow();
  }, [status]);

  if (!now) return <PaymentSkeleton />;

  if (!view) {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <h1 className="font-display text-ink text-[24px] font-bold">Booking tidak ditemukan</h1>
        <p className="text-muted mt-2 text-[15px]">
          Kode <span className="text-ink font-semibold">{kode || '-'}</span> tidak ada di data demo
          browser ini. Data demo tersimpan per browser, jadi booking dari perangkat lain tidak
          terbaca.
        </p>
        <div className="mt-5 flex justify-center">
          <Link href="/" className={buttonVariants({ variant: 'primary' })}>
            Cari lapangan
          </Link>
        </div>
      </Card>
    );
  }

  const { booking } = view;
  const metode: OnlinePaymentMethod =
    metodeOverride ??
    (booking.metodeBayar && booking.metodeBayar !== 'tunai' ? booking.metodeBayar : 'qris');
  const expiresMs = booking.dikunciSampai ? new Date(booking.dikunciSampai).getTime() : 0;
  const remainingMs = Math.max(0, expiresMs - now.getTime());
  const isExpired = view.status === 'batal';
  const dateLabel = formatWibDateLabel(view.booking.tanggal).fullLabel;

  function handlePaid() {
    setPaying(true);
    setError(null);
    try {
      payBooking(booking.kode, metode);
      showToast('Pembayaran berhasil (simulasi). Tidak ada uang yang ditagih.', 'success');
      showToast('E-tiket dikirim ke WhatsApp (simulasi)');
      router.push(`/tiket?kode=${encodeURIComponent(booking.kode)}`);
    } catch (err) {
      setError(errorMessage(err, 'Gagal menyelesaikan pembayaran.'));
      setPaying(false);
    }
  }

  function handleCancel() {
    const ok = runAction(
      () => cancelPendingBooking(booking.kode),
      'Booking dibatalkan, slot dilepas kembali.',
      'Gagal membatalkan booking.',
    );
    if (!ok) return;
    refreshClientNow();
    router.push(venueHref(view!.venueSlug));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <Card className="p-5 sm:p-6">
          {isExpired ? (
            <div className="space-y-4">
              <p className="rounded-pill bg-danger-bg text-danger inline-flex px-3 py-1 text-[12px] font-bold">
                Kunci slot habis / dibatalkan
              </p>
              <h1 className="font-display text-ink text-[26px] font-extrabold sm:text-[28px]">
                Waktu pembayaran sudah habis
              </h1>
              <p className="text-muted text-[15px]">
                Slot yang ditahan selama 15 menit sudah dilepas lagi supaya bisa dipesan pemain
                lain.
              </p>
              <Link
                href={venueHref(view.venueSlug, undefined, 'pilih-jadwal')}
                className={buttonVariants({ variant: 'primary' })}
              >
                Pilih jadwal ulang
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div>
                  <p className="text-[13px] font-semibold text-blue-600">
                    Kode booking: {booking.kode}
                  </p>
                  <h1 className="font-display text-ink mt-1 text-[26px] font-extrabold sm:text-[28px]">
                    Selesaikan pembayaran
                  </h1>
                </div>
                <div
                  className="rounded-control border-slot-empty-border bg-slot-prime border px-4 py-2 text-right"
                  aria-live="off"
                >
                  <p className="text-ink inline-flex items-center gap-1.5 text-[12px] font-semibold">
                    <ClockIcon className="h-3.5 w-3.5" />
                    Sisa waktu kunci slot
                  </p>
                  <p
                    className="font-display text-ink text-[22px] font-extrabold tabular-nums"
                    aria-label={`Sisa waktu ${formatCountdown(remainingMs)}`}
                  >
                    {formatCountdown(remainingMs)}
                  </p>
                </div>
              </div>

              <p className="rounded-control border-border bg-bg text-ink flex items-start gap-2 border px-3.5 py-2.5 text-[13px] font-semibold">
                <InfoIcon className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                Mode demo: tidak ada uang yang ditagih. Pilih metode mana saja lalu tekan tombol di
                bawah.
              </p>

              <fieldset>
                <legend className="text-ink text-[14px] font-bold">Metode pembayaran</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {METHODS.map((item) => {
                    const selected = metode === item.id;
                    return (
                      <label
                        key={item.id}
                        className={cn(
                          'rounded-control duration-fast flex min-h-[44px] cursor-pointer items-start gap-2.5 border p-3 transition-colors',
                          selected
                            ? 'border-blue-600 bg-sky-100'
                            : 'border-border-strong bg-surface hover:bg-bg',
                        )}
                      >
                        <input
                          type="radio"
                          name="metode"
                          value={item.id}
                          checked={selected}
                          onChange={() => setMetodeOverride(item.id)}
                          className="accent-navy-900 mt-1 h-4 w-4"
                        />
                        <span>
                          <span className="text-ink block text-[14px] font-bold">{item.label}</span>
                          <span className="text-muted block text-[12px]">{item.desc}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="rounded-card-sm border-border bg-bg border p-4 sm:p-5">
                <p className="text-muted text-[13px] font-semibold">Total tagihan</p>
                <p className="font-display text-navy-900 text-[28px] font-extrabold">
                  {formatRupiah(booking.total)}
                </p>

                {metode === 'qris' ? (
                  <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                    <QrImage
                      value={`LPTENNIS-DEMO|${booking.kode}|${booking.total}`}
                      size={160}
                      alt={`QRIS contoh untuk booking ${booking.kode}`}
                      className="border-border border p-1"
                    />
                    <div className="text-muted text-[13px]">
                      <p className="text-ink font-semibold">QRIS LP Tennis (contoh)</p>
                      <p className="mt-1">
                        QR ini hanya contoh dan tidak bisa dibayar. Di versi sungguhan, kamu scan QR
                        ini dari aplikasi bank atau e-wallet.
                      </p>
                    </div>
                  </div>
                ) : null}

                {metode === 'ewallet' ? (
                  <div className="mt-4">
                    <p className="text-ink text-[13px] font-semibold">Pilih e-wallet</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {EWALLETS.map((name) => (
                        <button
                          key={name}
                          type="button"
                          aria-pressed={ewallet === name}
                          onClick={() => setEwallet(name)}
                          className={cn(
                            'rounded-control min-h-[44px] cursor-pointer border px-4 text-[14px] font-semibold',
                            ewallet === name
                              ? 'text-ink border-blue-600 bg-sky-100'
                              : 'border-border-strong bg-surface text-ink hover:bg-bg',
                          )}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                    <p className="text-muted mt-3 text-[13px]">
                      Di versi sungguhan kamu diarahkan ke aplikasi {ewallet} untuk menyetujui
                      pembayaran.
                    </p>
                  </div>
                ) : null}

                {metode === 'va' ? (
                  <div className="mt-4">
                    <label htmlFor="bank-va" className="text-ink text-[13px] font-semibold">
                      Bank
                    </label>
                    <select
                      id="bank-va"
                      value={bank}
                      onChange={(e) => setBank(e.target.value)}
                      className="rounded-control border-border-strong bg-surface text-ink mt-1 block min-h-[44px] w-full border px-3 text-[14px] sm:w-56"
                    >
                      {BANKS.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                    <p className="text-muted mt-3 text-[13px]">
                      Nomor Virtual Account {bank} (contoh)
                    </p>
                    <p className="font-display text-ink text-[20px] font-extrabold tracking-wide tabular-nums">
                      {dummyVaNumber(booking.kode, bank)}
                    </p>
                  </div>
                ) : null}
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-control border-danger-border bg-danger-bg text-danger border px-3.5 py-2.5 text-[13px] font-medium"
                >
                  {error}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-3">
                <Button type="button" variant="primary" disabled={paying} onClick={handlePaid}>
                  {paying ? 'Memproses...' : 'Saya sudah bayar (simulasi)'}
                </Button>
                <Button type="button" variant="secondary" disabled={paying} onClick={handleCancel}>
                  Batalkan &amp; lepas slot
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="lg:col-span-5">
        <Card className="p-5 sm:p-6">
          <h2 className="font-display text-ink text-[20px] font-bold">Detail pesanan</h2>
          <dl className="mt-4 space-y-2.5 text-[14px]">
            <Row label="Venue" value={view.venueNama} />
            <Row label="Lapangan" value={view.courtNama} />
            <Row label="Tanggal" value={dateLabel} />
            <Row label="Jam main" value={`${view.hours.map((h) => formatJam(h)).join(', ')} WIB`} />
            <Row label="Pemesan" value={booking.pemesanNama} />
            {booking.slots.map((slot) => (
              <Row
                key={slot.jam}
                muted
                label={`Sewa ${formatJam(slot.jam)}${slot.isPrimeTime ? ' (prime time)' : ''}`}
                value={formatRupiah(slot.harga)}
              />
            ))}
            {booking.addons.map((addon) => (
              <Row
                key={addon.addonId}
                muted
                label={`${addon.nama} × ${addon.qty}`}
                value={formatRupiah(addon.hargaSatuan * addon.qty)}
              />
            ))}
            <div className="border-border flex justify-between gap-3 border-t pt-3">
              <dt className="text-ink font-bold">Total</dt>
              <dd className="font-display text-ink text-[20px] font-extrabold">
                {formatRupiah(booking.total)}
              </dd>
            </div>
          </dl>
          <p className="text-muted mt-3 text-[12px]">Harga adalah data contoh.</p>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={cn('text-right', muted ? 'text-ink' : 'text-ink font-semibold')}>{value}</dd>
    </div>
  );
}

function PaymentSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-12" aria-busy="true" aria-label="Memuat pembayaran">
      <div className="rounded-card bg-slot-booked h-[420px] animate-pulse lg:col-span-7" />
      <div className="rounded-card bg-slot-booked h-[300px] animate-pulse lg:col-span-5" />
    </div>
  );
}
