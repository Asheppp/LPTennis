'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { SlotButton, type SlotStatus } from '@/components/ui/slot-button';
import { showToast } from '@/components/ui/toast';
import { cn, formatJam, formatRupiah } from '@/lib/format';
import { getVenueSchedule } from '@/lib/store';
import type { PublicUser } from '@/lib/store/auth';
import {
  BookingError,
  bookingStatusLabel,
  cancelPaidBooking,
  describeBooking,
  getBookingPolicy,
  getUserBookings,
  hoursUntilBooking,
  rescheduleBooking,
  type BookingView,
} from '@/lib/store/booking';
import { refreshClientNow, useClientNow, useDemoState } from '@/lib/store/hooks';
import { formatWibDateLabel, getWibTodayString } from '@/lib/timezone';

/** Riwayat booking akun pemain dengan reschedule dan pembatalan (PRD F-13). */
export function MyBookings({ user }: { user: PublicUser }) {
  const state = useDemoState();
  const now = useClientNow();

  const { upcoming, history } = useMemo(() => {
    if (!now) return { upcoming: [], history: [] };
    const views = getUserBookings(state, user.id, now).map((b) => describeBooking(state, b, now));
    const isUpcoming = (v: BookingView) =>
      (v.status === 'lunas' || v.status === 'menunggu_bayar' || v.status === 'dikunci') &&
      hoursUntilBooking(v.booking, now) > -1;
    return {
      // Yang paling dekat di atas.
      upcoming: views.filter(isUpcoming).reverse(),
      history: views.filter((v) => !isUpcoming(v)),
    };
  }, [state, user.id, now]);

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-ink text-[28px] font-extrabold tracking-[-0.5px]">
              Booking Saya
            </h1>
            <p className="text-muted mt-1 text-[15px]">
              Halo, {user.nama}. Reschedule dan pembatalan dengan refund penuh bisa dilakukan paling
              lambat 24 jam sebelum jadwal main.
            </p>
          </div>
          <Link href="/" className={buttonVariants({ variant: 'primary' })}>
            Booking lagi
          </Link>
        </div>

        {!now ? (
          <div className="mt-6 space-y-3" aria-busy="true" aria-label="Memuat booking">
            <div className="rounded-card-lg bg-slot-booked h-36 animate-pulse" />
            <div className="rounded-card-lg bg-slot-booked h-36 animate-pulse" />
          </div>
        ) : (
          <>
            <section aria-labelledby="booking-upcoming" className="mt-8">
              <h2 id="booking-upcoming" className="font-display text-ink text-[20px] font-bold">
                Akan datang
              </h2>
              {upcoming.length === 0 ? (
                <Card className="text-muted mt-3 p-6 text-[15px]">
                  Belum ada booking aktif.{' '}
                  <Link href="/" className="font-semibold text-blue-600 underline">
                    Cari lapangan
                  </Link>
                </Card>
              ) : (
                <ul className="mt-3 space-y-3">
                  {upcoming.map((view) => (
                    <li key={view.booking.kode}>
                      <BookingCard view={view} now={now} />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {history.length > 0 ? (
              <section aria-labelledby="booking-history" className="mt-10">
                <h2 id="booking-history" className="font-display text-ink text-[20px] font-bold">
                  Riwayat
                </h2>
                <ul className="mt-3 space-y-3">
                  {history.map((view) => (
                    <li key={view.booking.kode}>
                      <BookingCard view={view} now={now} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}

function statusChipClass(view: BookingView): string {
  if (view.status === 'batal') return 'bg-danger-bg text-danger';
  if (view.status === 'lunas') return 'bg-sky-100 text-navy-900';
  if (view.status === 'menunggu_bayar' || view.status === 'dikunci')
    return 'bg-slot-prime text-ink';
  return 'bg-bg text-muted';
}

function BookingCard({ view, now }: { view: BookingView; now: Date }) {
  const { booking } = view;
  const policy = getBookingPolicy(booking, view.venue, now);
  const [mode, setMode] = useState<'idle' | 'reschedule' | 'cancel'>('idle');
  const dateLabel = formatWibDateLabel(booking.tanggal, getWibTodayString(now));

  function handleCancel() {
    try {
      const { refunded } = cancelPaidBooking(booking.kode);
      refreshClientNow();
      showToast(
        refunded
          ? 'Booking dibatalkan. Refund penuh diproses (simulasi).'
          : 'Booking dibatalkan tanpa refund (kurang dari 24 jam).',
      );
      setMode('idle');
    } catch (err) {
      showToast(err instanceof BookingError ? err.message : 'Gagal membatalkan booking.', 'danger');
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-blue-600">{booking.kode}</p>
          <h3 className="font-display text-ink mt-0.5 text-[18px] font-bold">{view.venueNama}</h3>
          <p className="text-muted mt-1 text-[14px]">
            {view.courtNama} · {dateLabel.shortDay}, {dateLabel.shortDate} ·{' '}
            {view.hours.map((h) => formatJam(h)).join(', ')} WIB
          </p>
        </div>
        <div className="text-right">
          <span
            className={cn(
              'rounded-pill inline-flex px-3 py-1 text-[12px] font-bold',
              statusChipClass(view),
            )}
          >
            {bookingStatusLabel(view.status, Boolean(booking.checkedInAt))}
          </span>
          <p className="font-display text-ink mt-1.5 text-[18px] font-extrabold">
            {formatRupiah(booking.total)}
          </p>
          {booking.refundPada ? (
            <p className="text-muted text-[12px]">Refund penuh (simulasi)</p>
          ) : null}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {policy.canPay ? (
          <Link
            href={`/pembayaran?kode=${encodeURIComponent(booking.kode)}`}
            className={buttonVariants({ variant: 'primary' })}
          >
            Lanjutkan pembayaran
          </Link>
        ) : null}
        {view.status === 'lunas' || view.status === 'selesai' ? (
          <Link
            href={`/tiket?kode=${encodeURIComponent(booking.kode)}`}
            className={buttonVariants({ variant: 'primary' })}
          >
            Lihat e-tiket
          </Link>
        ) : null}
        {policy.canReschedule ? (
          <Button
            type="button"
            variant="secondary"
            aria-expanded={mode === 'reschedule'}
            onClick={() => setMode(mode === 'reschedule' ? 'idle' : 'reschedule')}
          >
            Reschedule
          </Button>
        ) : null}
        {policy.canCancelPaid ? (
          <Button
            type="button"
            variant="ghost"
            aria-expanded={mode === 'cancel'}
            onClick={() => setMode(mode === 'cancel' ? 'idle' : 'cancel')}
          >
            Batalkan
          </Button>
        ) : null}
        {view.status === 'lunas' && policy.reason ? (
          <p className="text-muted text-[13px]">{policy.reason}</p>
        ) : null}
      </div>

      {mode === 'cancel' ? (
        <div className="rounded-control border-danger-border bg-danger-bg mt-4 border p-4">
          <p className="text-ink text-[14px] font-semibold">
            {policy.refundEligible
              ? 'Batalkan booking ini? Refund penuh akan diproses (simulasi).'
              : 'Jadwal kurang dari 24 jam lagi. Booking bisa dibatalkan, tetapi tanpa refund.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="primary" onClick={handleCancel}>
              Ya, batalkan
            </Button>
            <Button type="button" variant="secondary" onClick={() => setMode('idle')}>
              Tidak jadi
            </Button>
          </div>
        </div>
      ) : null}

      {mode === 'reschedule' && view.venue ? (
        <ReschedulePanel view={view} now={now} onDone={() => setMode('idle')} />
      ) : null}
    </Card>
  );
}

function ReschedulePanel({
  view,
  now,
  onDone,
}: {
  view: BookingView;
  now: Date;
  onDone: () => void;
}) {
  const { booking } = view;
  const state = useDemoState();
  const venue = view.venue!;
  const needed = booking.slots.length;
  const todayStr = getWibTodayString(now);
  const schedule = useMemo(() => getVenueSchedule(state, venue, now), [state, venue, now]);
  const courts = venue.courts.filter((c) => c.aktif);

  const [tanggal, setTanggal] = useState(booking.tanggal);
  const [courtId, setCourtId] = useState(booking.courtId);
  const [hours, setHours] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  const day = schedule.find((d) => d.dateStr === tanggal) ?? schedule[0];
  const slots = day?.courts.find((c) => c.courtId === courtId)?.slots ?? [];
  const isOwnSlot = (hour: number) =>
    tanggal === booking.tanggal && courtId === booking.courtId && view.hours.includes(hour);

  function toggle(hour: number) {
    setError(null);
    setHours((prev) =>
      prev.includes(hour)
        ? prev.filter((h) => h !== hour)
        : prev.length >= needed
          ? [...prev.slice(1), hour].sort((a, b) => a - b)
          : [...prev, hour].sort((a, b) => a - b),
    );
  }

  function submit() {
    try {
      const { selisih } = rescheduleBooking(booking.kode, { tanggal, courtId, hours });
      refreshClientNow();
      const extra =
        selisih > 0
          ? ` Selisih ${formatRupiah(selisih)} dibayar di venue (simulasi).`
          : selisih < 0
            ? ` Kelebihan ${formatRupiah(-selisih)} dikembalikan (simulasi).`
            : '';
      showToast(`Jadwal dipindah.${extra} E-tiket baru dikirim ke WhatsApp (simulasi).`);
      onDone();
    } catch (err) {
      setError(err instanceof BookingError ? err.message : 'Gagal memindah jadwal.');
    }
  }

  return (
    <div className="border-border mt-4 border-t pt-4">
      <p className="text-ink text-[14px] font-semibold">
        Pilih jadwal baru ({needed} jam, sama seperti booking awal)
      </p>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Tanggal baru">
        {schedule.map((d) => {
          const label = formatWibDateLabel(d.dateStr, todayStr);
          return (
            <Chip
              key={d.dateStr}
              active={tanggal === d.dateStr}
              onClick={() => {
                setTanggal(d.dateStr);
                setHours([]);
              }}
            >
              {label.shortDay}, {label.shortDate}
            </Chip>
          );
        })}
      </div>

      {courts.length > 1 ? (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Lapangan baru">
          {courts.map((court) => (
            <Chip
              key={court.id}
              active={courtId === court.id}
              onClick={() => {
                setCourtId(court.id);
                setHours([]);
              }}
            >
              {court.nama}
            </Chip>
          ))}
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {slots.map((slot) => {
          const free = slot.status !== 'booked' || isOwnSlot(slot.hour);
          const status: SlotStatus = !free
            ? 'booked'
            : hours.includes(slot.hour)
              ? 'selected'
              : slot.isPrimeTime
                ? 'prime'
                : 'empty';
          return (
            <SlotButton
              key={slot.hour}
              hour={slot.hour}
              price={slot.price}
              status={status}
              onClick={() => toggle(slot.hour)}
            />
          );
        })}
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-control border-danger-border bg-danger-bg text-danger mt-3 border px-3.5 py-2.5 text-[13px] font-medium"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="primary" disabled={hours.length !== needed} onClick={submit}>
          {hours.length === needed
            ? 'Simpan jadwal baru'
            : `Pilih ${needed - hours.length} jam lagi`}
        </Button>
        <Button type="button" variant="secondary" onClick={onDone}>
          Batal
        </Button>
      </div>
    </div>
  );
}
