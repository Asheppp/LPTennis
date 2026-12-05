'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ClockIcon, QrCodeIcon } from '@/components/ui/icons';
import { formatJam, formatRupiah } from '@/lib/format';

export interface PaymentPanelProps {
  kode: string;
  status: string;
  venueName: string;
  venueSlug: string;
  courtName: string;
  dateLabel: string;
  hours: number[];
  addons: Array<{ nama: string; qty: number; hargaSatuan: number }>;
  total: number;
  metode: string;
  gatewayRef: string;
  dikunciSampaiIso: string | null;
  providerMode: 'mock' | 'xendit';
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.floor(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PaymentPanel({
  kode,
  status,
  venueName,
  venueSlug,
  courtName,
  dateLabel,
  hours,
  addons,
  total,
  metode,
  gatewayRef,
  dikunciSampaiIso,
  providerMode,
}: PaymentPanelProps) {
  const router = useRouter();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const expiresMs = dikunciSampaiIso ? new Date(dikunciSampaiIso).getTime() : 0;
  const remainingMs = expiresMs > 0 ? Math.max(0, expiresMs - nowMs) : 0;
  const isExpired =
    status === 'batal' || (status === 'menunggu_bayar' && expiresMs > 0 && remainingMs === 0);

  useEffect(() => {
    if (status === 'lunas') {
      router.replace(`/tiket/${kode}`);
      return;
    }
    if (!dikunciSampaiIso || status !== 'menunggu_bayar') return;

    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status, dikunciSampaiIso, kode, router]);

  async function handleMockPaySuccess() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/payments/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gatewayRef,
          bookingCode: kode,
          status: 'PAID',
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Gagal menyelesaikan pembayaran.');
        setLoading(false);
        return;
      }
      router.push(`/tiket/${kode}`);
      router.refresh();
    } catch {
      setError('Gagal menghubungi server pembayaran.');
      setLoading(false);
    }
  }

  async function handleCancel() {
    setLoading(true);
    setError(null);
    try {
      await fetch(`/api/bookings/${kode}/cancel`, { method: 'POST' });
      router.push(`/venue/${venueSlug}`);
      router.refresh();
    } catch {
      setError('Gagal membatalkan booking.');
      setLoading(false);
    }
  }

  const metodeLabel =
    metode === 'qris'
      ? 'QRIS'
      : metode === 'ewallet'
        ? 'E-Wallet'
        : metode === 'va'
          ? 'Transfer Virtual Account'
          : metode;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <Card className="p-6">
          {isExpired ? (
            <div className="space-y-4">
              <p className="rounded-pill bg-danger-bg text-danger inline-flex px-3 py-1 text-[12px] font-bold">
                Kunci Slot Kedaluwarsa / Dibatalkan
              </p>
              <h1 className="font-display text-ink text-[28px] font-extrabold">
                Waktu pembayaran sudah habis
              </h1>
              <p className="text-muted text-[15px]">
                Slot yang sebelumnya ditahan selama 15 menit sudah dilepas kembali agar bisa dipesan
                pemain lain.
              </p>
              <Link
                href={`/venue/${venueSlug}#pilih-jadwal`}
                className={buttonVariants({ variant: 'primary' })}
              >
                Pilih jadwal ulang
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                <div>
                  <p className="text-[13px] font-semibold text-blue-600">Kode booking: {kode}</p>
                  <h1 className="font-display text-ink mt-1 text-[28px] font-extrabold">
                    Selesaikan Pembayaran
                  </h1>
                </div>

                <div className="rounded-control border-slot-empty-border bg-slot-prime border px-4 py-2 text-right">
                  <p className="text-ink inline-flex items-center gap-1.5 text-[12px] font-semibold">
                    <ClockIcon className="h-3.5 w-3.5" />
                    Sisa waktu kunci slot
                  </p>
                  <p className="font-display text-ink text-[22px] font-extrabold">
                    {formatCountdown(remainingMs)}
                  </p>
                </div>
              </div>

              <div className="rounded-card-sm border-border bg-bg border p-5">
                <p className="text-muted text-[13px] font-semibold">Metode terpilih</p>
                <p className="font-display text-ink mt-0.5 text-[18px] font-bold">{metodeLabel}</p>
                <p className="font-display text-navy-900 mt-2 text-[28px] font-extrabold">
                  {formatRupiah(total)}
                </p>

                {metode === 'qris' ? (
                  <div className="rounded-control border-border bg-surface mt-4 flex items-center gap-4 border p-4">
                    <div className="rounded-control border-border bg-bg text-navy-900 flex h-20 w-20 shrink-0 items-center justify-center border">
                      <QrCodeIcon className="h-12 w-12" />
                    </div>
                    <div className="text-muted text-[13px]">
                      <p className="text-ink font-semibold">QRIS LP Tennis ({providerMode})</p>
                      <p className="mt-1">Ref: {gatewayRef}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-muted mt-3 text-[13px]">Referensi pembayaran: {gatewayRef}</p>
                )}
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
                <Button
                  type="button"
                  variant="primary"
                  disabled={loading}
                  onClick={handleMockPaySuccess}
                >
                  {loading ? 'Memproses...' : 'Simulasi Pembayaran Berhasil'}
                </Button>
                <Button type="button" variant="secondary" disabled={loading} onClick={handleCancel}>
                  Batalkan &amp; Lepas Slot
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="lg:col-span-5">
        <Card className="p-6">
          <h2 className="font-display text-ink text-[20px] font-bold">Detail Pesanan</h2>
          <dl className="mt-4 space-y-2.5 text-[14px]">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Venue</dt>
              <dd className="text-ink text-right font-semibold">{venueName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Lapangan</dt>
              <dd className="text-ink text-right font-semibold">{courtName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Tanggal</dt>
              <dd className="text-ink text-right font-semibold">{dateLabel}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Jam main</dt>
              <dd className="text-ink text-right font-semibold">
                {hours.map((h) => formatJam(h)).join(', ')} WIB
              </dd>
            </div>
            {addons.map((addon) => (
              <div key={addon.nama} className="flex justify-between gap-3">
                <dt className="text-muted">
                  {addon.nama} × {addon.qty}
                </dt>
                <dd className="text-ink text-right font-semibold">
                  {formatRupiah(addon.hargaSatuan * addon.qty)}
                </dd>
              </div>
            ))}
            <div className="border-border flex justify-between gap-3 border-t pt-3">
              <dt className="text-ink font-bold">Total</dt>
              <dd className="font-display text-ink text-[20px] font-extrabold">
                {formatRupiah(total)}
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
