'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { SlotButton, type SlotStatus } from '@/components/ui/slot-button';
import { cn, formatJam, formatRupiah } from '@/lib/format';
import { formatSurfaceLabel } from '@/lib/pricing';
import { getCurrentUser } from '@/lib/store/auth';
import { MobileScheduleBar } from '@/components/venue/mobile-schedule-bar';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { createBooking, isValidWaNumber } from '@/lib/store/booking';
import { useClientNow, useDemoState } from '@/lib/store/hooks';
import { formatWibDateLabel } from '@/lib/timezone';
import type { VenueDetailData, VenueSlotMatrixDay } from '@/lib/venues';
import { errorMessage as toErrorMessage } from '@/lib/store/errors';

export interface VenueBookingSectionProps {
  venue: VenueDetailData;
  initialDate?: string;
  initialHour?: number | null;
  todayStr: string;
}

/** id tombol "Bayar Sekarang"; bar bawah HP disembunyikan selama tombol ini terlihat. */
const PAY_BUTTON_ID = 'checkout-pay-button';

interface FieldErrors {
  nama?: string;
  noWa?: string;
}

/** Validasi data pemesan, dengan aturan yang sama seperti `createBooking`. */
function validatePemesan(nama: string, noWa: string): FieldErrors {
  const errors: FieldErrors = {};
  const trimmed = nama.trim();
  if (trimmed.length === 0) errors.nama = 'Isi nama lengkap pemesan.';
  else if (trimmed.length < 2) errors.nama = 'Nama pemesan minimal 2 karakter.';
  if (noWa.trim().length === 0) errors.noWa = 'Isi nomor WhatsApp untuk menerima e-tiket.';
  else if (!isValidWaNumber(noWa)) {
    errors.noWa = 'Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890.';
  }
  return errors;
}

const PAYMENT_METHODS = [
  { id: 'qris', label: 'QRIS', desc: 'Scan QR dari semua aplikasi bank & e-wallet' },
  { id: 'ewallet', label: 'E-Wallet', desc: 'GoPay, OVO, DANA, ShopeePay' },
  { id: 'va', label: 'Transfer Virtual Account', desc: 'BCA, BNI, BRI, Mandiri' },
] as const;

/**
 * Komponen pilih jadwal + add-on + checkout + polling real-time 10 detik (PRD F-06..F-10).
 */
export function VenueBookingSection({
  venue,
  initialDate,
  initialHour = null,
  todayStr,
}: VenueBookingSectionProps) {
  const router = useRouter();
  // Jadwal selalu terbaru dari store: booking, walk-in, dan blokir dari tab lain langsung masuk.
  const scheduleDays: VenueSlotMatrixDay[] = venue.scheduleDays;

  const validInitialDate = venue.scheduleDays.some((d) => d.dateStr === initialDate)
    ? initialDate!
    : (venue.scheduleDays[0]?.dateStr ?? todayStr);

  const [selectedDate, setSelectedDate] = useState<string>(validInitialDate);
  const [selectedCourtId, setSelectedCourtId] = useState<string>(venue.courts[0]?.id ?? '');
  const [rawSelectedHours, setSelectedHours] = useState<number[]>(() => {
    if (initialHour === null) return [];
    const day = venue.scheduleDays.find((d) => d.dateStr === validInitialDate);
    const court = day?.courts.find((c) => c.courtId === (venue.courts[0]?.id ?? ''));
    const slot = court?.slots.find((s) => s.hour === initialHour);
    return slot && slot.status !== 'booked' ? [initialHour] : [];
  });

  const demoState = useDemoState();
  const currentUser = getCurrentUser(demoState);
  const now = useClientNow();
  const reducedMotion = usePrefersReducedMotion();
  const namaRef = useRef<HTMLInputElement | null>(null);
  const noWaRef = useRef<HTMLInputElement | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});
  // Isi otomatis data pemesan dari akun yang sedang masuk.
  const [pemesanNama, setPemesanNama] = useState(() => currentUser?.nama ?? '');
  const [pemesanNoWa, setPemesanNoWa] = useState(() => currentUser?.noWa ?? '');
  const [pemesanEmail, setPemesanEmail] = useState(() => currentUser?.email ?? '');
  const [metode, setMetode] = useState<'qris' | 'ewallet' | 'va'>('qris');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Jam terpilih yang baru saja terisi (misal walk-in dari mitra di tab lain) otomatis dilepas.
  const takenSelectedHours = useMemo(() => {
    const day = scheduleDays.find((d) => d.dateStr === selectedDate);
    const court = day?.courts.find((c) => c.courtId === selectedCourtId);
    if (!court) return [];
    return rawSelectedHours.filter((hour) => {
      const slot = court.slots.find((s) => s.hour === hour);
      return !slot || slot.status === 'booked';
    });
  }, [scheduleDays, selectedDate, selectedCourtId, rawSelectedHours]);
  const selectedHours = rawSelectedHours.filter((hour) => !takenSelectedHours.includes(hour));
  const pollingNotice =
    takenSelectedHours.length > 0
      ? 'Sebagian jam yang kamu pilih baru saja dipesan orang lain dan otomatis dilepas.'
      : null;

  const activeDay = useMemo(
    () => scheduleDays.find((d) => d.dateStr === selectedDate) ?? scheduleDays[0],
    [scheduleDays, selectedDate],
  );

  const activeCourt = useMemo(
    () => venue.courts.find((c) => c.id === selectedCourtId) ?? venue.courts[0],
    [venue.courts, selectedCourtId],
  );

  const courtSlots = useMemo(() => {
    if (!activeDay || !activeCourt) return [];
    return activeDay.courts.find((c) => c.courtId === activeCourt.id)?.slots ?? [];
  }, [activeDay, activeCourt]);

  // Ganti tanggal atau lapangan mengosongkan jam yang dipilih (DESIGN.md §6.2)
  function handleChangeDate(nextDate: string) {
    setSelectedDate(nextDate);
    setSelectedHours([]);
    setErrorMessage(null);
  }

  function handleChangeCourt(nextCourtId: string) {
    setSelectedCourtId(nextCourtId);
    setSelectedHours([]);
    setErrorMessage(null);
  }

  function toggleHour(hour: number) {
    setErrorMessage(null);
    setSelectedHours(
      selectedHours.includes(hour)
        ? selectedHours.filter((h) => h !== hour)
        : [...selectedHours, hour].sort((a, b) => a - b),
    );
  }

  function updateAddonQty(addonId: string, delta: number) {
    setAddonQty((prev) => {
      const nextVal = Math.max(0, Math.min(20, (prev[addonId] ?? 0) + delta));
      return { ...prev, [addonId]: nextVal };
    });
  }

  const courtSubtotal = courtSlots
    .filter((slot) => selectedHours.includes(slot.hour))
    .reduce((sum, slot) => sum + slot.price, 0);

  const selectedAddons = venue.addons
    .map((addon) => ({
      ...addon,
      qty: addonQty[addon.id] ?? 0,
    }))
    .filter((addon) => addon.qty > 0);

  const addonsSubtotal = selectedAddons.reduce((sum, item) => sum + item.harga * item.qty, 0);
  const grandTotal = courtSubtotal + addonsSubtotal;
  const selectedDateLabel = formatWibDateLabel(selectedDate, todayStr);

  // Booking milik pengguna ini yang slotnya masih dikunci (mis. kembali dari halaman bayar).
  const activeLock = useMemo(() => {
    if (!now) return null;
    const booking = demoState.bookings.find(
      (b) =>
        !b.seed &&
        b.venueId === venue.id &&
        b.status === 'menunggu_bayar' &&
        b.dikunciSampai !== null &&
        new Date(b.dikunciSampai).getTime() > now.getTime() &&
        (currentUser ? b.userId === currentUser.id : b.userId === null),
    );
    return booking?.dikunciSampai ? { kode: booking.kode, expiresAt: booking.dikunciSampai } : null;
  }, [demoState.bookings, venue.id, currentUser, now]);

  function focusField(input: HTMLInputElement | null) {
    if (!input) return;
    input.scrollIntoView?.({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
    input.focus({ preventScroll: true });
  }

  function scrollToSchedule() {
    const target = document.getElementById('pilih-jadwal-heading');
    target?.scrollIntoView?.({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
    target?.focus({ preventScroll: true });
  }

  /**
   * Satu-satunya aksi bayar: dipakai tombol "Bayar Sekarang" di ringkasan dan "Lanjut bayar"
   * di bar bawah HP. Data pemesan dicek dulu; field pertama yang salah difokuskan.
   */
  function submitCheckout() {
    if (submitting) return;
    if (selectedHours.length === 0 || !activeCourt) {
      setErrorMessage('Pilih minimal satu jam main sebelum melanjutkan.');
      return;
    }

    const errors = validatePemesan(pemesanNama, pemesanNoWa);
    setFieldErrors(errors);
    if (errors.nama || errors.noWa) {
      setErrorMessage(null);
      focusField(errors.nama ? namaRef.current : noWaRef.current);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const booking = createBooking({
        venueSlug: venue.slug,
        courtId: activeCourt.id,
        tanggal: selectedDate,
        hours: selectedHours,
        addons: selectedAddons.map((a) => ({ addonId: a.id, qty: a.qty })),
        pemesanNama,
        pemesanNoWa,
        pemesanEmail,
        metode,
        userId: currentUser?.id ?? null,
      });
      router.push(`/pembayaran?kode=${encodeURIComponent(booking.kode)}`);
    } catch (err) {
      setErrorMessage(toErrorMessage(err, 'Gagal mengunci slot. Silakan coba lagi.'));
      setSubmitting(false);
    }
  }

  function handleCheckoutSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    submitCheckout();
  }

  return (
    <section
      id="pilih-jadwal"
      aria-labelledby="pilih-jadwal-heading"
      className="lp-venue-enter lp-venue-enter-2 mt-10"
    >
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-8">
          <Card className="p-5 sm:p-6">
            <h2
              id="pilih-jadwal-heading"
              tabIndex={-1}
              className="font-display text-ink scroll-mt-24 text-[24px] font-extrabold tracking-[-0.5px]"
            >
              1. Pilih tanggal (WIB)
            </h2>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Pilih tanggal">
              {scheduleDays.map((day) => {
                const label = formatWibDateLabel(day.dateStr, todayStr);
                return (
                  <Chip
                    key={day.dateStr}
                    active={selectedDate === day.dateStr}
                    onClick={() => handleChangeDate(day.dateStr)}
                  >
                    {label.shortDay}, {label.shortDate}
                  </Chip>
                );
              })}
            </div>

            <h3 className="font-display text-ink mt-7 text-[20px] font-bold">2. Pilih lapangan</h3>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Pilih lapangan">
              {venue.courts.map((court) => (
                <Chip
                  key={court.id}
                  active={selectedCourtId === court.id}
                  onClick={() => handleChangeCourt(court.id)}
                >
                  {court.nama} · {formatSurfaceLabel(court.permukaan)} ·{' '}
                  {court.indoor ? 'Indoor' : 'Outdoor'}
                </Chip>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-ink text-[20px] font-bold">3. Pilih jam main</h3>
              <div className="text-muted flex flex-wrap items-center gap-3 text-[12px]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="border-slot-empty-border bg-surface h-3.5 w-3.5 rounded-xs border" />
                  Kosong
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="border-slot-empty-border bg-slot-prime h-3.5 w-3.5 rounded-xs border" />
                  Prime time
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="bg-navy-900 h-3.5 w-3.5 rounded-xs" />
                  Dipilih
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="border-border bg-slot-booked h-3.5 w-3.5 rounded-xs border" />
                  Terisi
                </span>
              </div>
            </div>

            {pollingNotice ? (
              <div
                role="status"
                className="rounded-control border-danger-border bg-danger-bg text-danger mt-3 border px-3.5 py-2.5 text-[13px] font-medium"
              >
                {pollingNotice}
              </div>
            ) : null}

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {courtSlots.map((slot) => {
                const status: SlotStatus =
                  slot.status === 'booked'
                    ? 'booked'
                    : selectedHours.includes(slot.hour)
                      ? 'selected'
                      : slot.status;

                return (
                  <SlotButton
                    key={slot.hour}
                    hour={slot.hour}
                    price={slot.price}
                    status={status}
                    onClick={() => toggleHour(slot.hour)}
                  />
                );
              })}
            </div>

            {venue.addons.length > 0 ? (
              <div className="border-border mt-8 border-t pt-6">
                <h3 className="font-display text-ink text-[20px] font-bold">
                  4. Tambahan (opsional)
                </h3>
                <p className="text-muted mt-1 text-[14px]">
                  Sewa raket, bola, atau minuman yang tersedia di {venue.nama}.
                </p>

                <div className="mt-4 space-y-2.5">
                  {venue.addons.map((addon) => {
                    const qty = addonQty[addon.id] ?? 0;
                    return (
                      <div
                        key={addon.id}
                        className="rounded-card-sm border-border bg-bg flex flex-wrap items-center justify-between gap-3 border p-3.5"
                      >
                        <div>
                          <p className="font-display text-ink text-[15px] font-bold">
                            {addon.nama}
                          </p>
                          <p className="text-muted text-[13px]">
                            {formatRupiah(addon.harga)}
                            {addon.satuan ? ` ${addon.satuan}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateAddonQty(addon.id, -1)}
                            disabled={qty === 0}
                            aria-label={`Kurangi ${addon.nama}`}
                            className="rounded-control border-border-strong bg-surface text-ink inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border text-[18px] font-bold disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            −
                          </button>
                          <span className="font-display text-ink min-w-[28px] text-center text-[15px] font-bold">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateAddonQty(addon.id, 1)}
                            aria-label={`Tambah ${addon.nama}`}
                            className="rounded-control border-border-strong bg-surface text-ink inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border text-[18px] font-bold hover:bg-sky-100"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </Card>
        </div>

        {/* Ringkasan booking & Checkout sticky di kanan (DESIGN.md §5 & §9.4) */}
        <aside className="lg:sticky lg:top-24 lg:col-span-4">
          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-ink text-[20px] font-bold">Ringkasan booking</h2>

            <dl className="border-border mt-4 space-y-2 border-b pb-4 text-[14px]">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Venue</dt>
                <dd className="text-ink text-right font-semibold">{venue.nama}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Lapangan</dt>
                <dd className="text-ink text-right font-semibold">{activeCourt?.nama ?? '-'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Tanggal</dt>
                <dd className="text-ink text-right font-semibold">{selectedDateLabel.fullLabel}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Jam dipilih</dt>
                <dd className="text-ink text-right font-semibold">
                  {selectedHours.length > 0
                    ? selectedHours.map((h) => formatJam(h)).join(', ')
                    : 'Belum dipilih'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Sewa lapangan</dt>
                <dd className="text-ink text-right font-semibold">{formatRupiah(courtSubtotal)}</dd>
              </div>
              {addonsSubtotal > 0 ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Tambahan</dt>
                  <dd className="text-ink text-right font-semibold">
                    {formatRupiah(addonsSubtotal)}
                  </dd>
                </div>
              ) : null}
            </dl>

            <form onSubmit={handleCheckoutSubmit} noValidate className="mt-4 space-y-4">
              <div className="space-y-3">
                <h3 className="text-ink text-[14px] font-bold">Data pemesan</h3>
                <Input
                  ref={namaRef}
                  name="pemesanNama"
                  label="Nama lengkap"
                  placeholder="Contoh: Raka Pratama"
                  required
                  autoComplete="name"
                  value={pemesanNama}
                  error={fieldErrors.nama}
                  onChange={(e) => {
                    setPemesanNama(e.target.value);
                    if (fieldErrors.nama) setFieldErrors((prev) => ({ ...prev, nama: undefined }));
                  }}
                />
                <Input
                  ref={noWaRef}
                  name="pemesanNoWa"
                  label="Nomor WhatsApp"
                  type="tel"
                  placeholder="0812xxxxxxxx"
                  required
                  autoComplete="tel"
                  value={pemesanNoWa}
                  error={fieldErrors.noWa}
                  onChange={(e) => {
                    setPemesanNoWa(e.target.value);
                    if (fieldErrors.noWa) setFieldErrors((prev) => ({ ...prev, noWa: undefined }));
                  }}
                  helperText="E-tiket dan kode QR dikirim ke WhatsApp ini."
                />
                <Input
                  name="pemesanEmail"
                  label="Email (opsional)"
                  type="email"
                  placeholder="nama@email.com"
                  value={pemesanEmail}
                  onChange={(e) => setPemesanEmail(e.target.value)}
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-ink text-[14px] font-bold">Metode pembayaran</legend>
                {PAYMENT_METHODS.map((item) => {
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
                        onChange={() => setMetode(item.id)}
                        className="accent-navy-900 mt-1 h-4 w-4"
                      />
                      <span>
                        <span className="text-ink block text-[14px] font-bold">{item.label}</span>
                        <span className="text-muted block text-[12px]">{item.desc}</span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>

              <div className="border-border flex items-baseline justify-between border-t pt-3">
                <span className="text-muted text-[14px] font-medium">Total bayar</span>
                <span
                  className="font-display text-ink text-[24px] font-extrabold"
                  data-testid="summary-total"
                >
                  {formatRupiah(grandTotal)}
                </span>
              </div>

              {errorMessage ? (
                <p
                  role="alert"
                  className="rounded-control border-danger-border bg-danger-bg text-danger border px-3 py-2 text-[13px] font-medium"
                >
                  {errorMessage}
                </p>
              ) : null}

              <Button
                id={PAY_BUTTON_ID}
                type="submit"
                variant="primary"
                fullWidth
                disabled={selectedHours.length === 0 || submitting}
              >
                {submitting
                  ? 'Mengunci slot...'
                  : selectedHours.length === 0
                    ? 'Pilih jam terlebih dahulu'
                    : 'Bayar Sekarang'}
              </Button>

              <p className="text-muted text-[12px] leading-relaxed">
                Slot akan dikunci selama 15 menit saat kamu menekan Bayar Sekarang.
              </p>
            </form>
          </Card>
        </aside>
      </div>

      <MobileScheduleBar
        startingPrice={venue.startingPrice}
        selection={
          selectedHours.length > 0 && activeCourt
            ? { hoursCount: selectedHours.length, courtName: activeCourt.nama, total: grandTotal }
            : null
        }
        lock={activeLock}
        submitting={submitting}
        onPay={submitCheckout}
        onPickSchedule={scrollToSchedule}
        payButtonId={PAY_BUTTON_ID}
      />
    </section>
  );
}
