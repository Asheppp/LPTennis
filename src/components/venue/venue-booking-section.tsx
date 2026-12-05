'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { SlotButton, type SlotStatus } from '@/components/ui/slot-button';
import { cn, formatJam, formatRupiah } from '@/lib/format';
import { formatSurfaceLabel } from '@/lib/pricing';
import { formatWibDateLabel } from '@/lib/timezone';
import type { VenueDetailData, VenueSlotMatrixDay } from '@/lib/venues';

export interface VenueBookingSectionProps {
  venue: VenueDetailData;
  initialDate?: string;
  initialHour?: number | null;
  todayStr: string;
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
  const [scheduleDays, setScheduleDays] = useState<VenueSlotMatrixDay[]>(venue.scheduleDays);

  const validInitialDate = venue.scheduleDays.some((d) => d.dateStr === initialDate)
    ? initialDate!
    : (venue.scheduleDays[0]?.dateStr ?? todayStr);

  const [selectedDate, setSelectedDate] = useState<string>(validInitialDate);
  const [selectedCourtId, setSelectedCourtId] = useState<string>(venue.courts[0]?.id ?? '');
  const [selectedHours, setSelectedHours] = useState<number[]>(() => {
    if (initialHour === null) return [];
    const day = venue.scheduleDays.find((d) => d.dateStr === validInitialDate);
    const court = day?.courts.find((c) => c.courtId === (venue.courts[0]?.id ?? ''));
    const slot = court?.slots.find((s) => s.hour === initialHour);
    return slot && slot.status !== 'booked' ? [initialHour] : [];
  });

  const [addonQty, setAddonQty] = useState<Record<string, number>>({});
  const [pemesanNama, setPemesanNama] = useState('');
  const [pemesanNoWa, setPemesanNoWa] = useState('');
  const [pemesanEmail, setPemesanEmail] = useState('');
  const [metode, setMetode] = useState<'qris' | 'ewallet' | 'va'>('qris');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pollingNotice, setPollingNotice] = useState<string | null>(null);

  const refreshSlots = useCallback(async () => {
    try {
      const res = await fetch(`/api/venues/${venue.slug}/slots`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { scheduleDays?: VenueSlotMatrixDay[] };
      if (!data.scheduleDays) return;

      setScheduleDays(data.scheduleDays);
      setSelectedHours((prev) => {
        if (prev.length === 0) return prev;
        const activeDay = data.scheduleDays?.find((d) => d.dateStr === selectedDate);
        const activeCourt = activeDay?.courts.find((c) => c.courtId === selectedCourtId);
        if (!activeCourt) return prev;
        const stillAvailable = prev.filter((hour) => {
          const slot = activeCourt.slots.find((s) => s.hour === hour);
          return slot && slot.status !== 'booked';
        });
        if (stillAvailable.length < prev.length) {
          setPollingNotice(
            'Sebagian jam yang kamu pilih baru saja dipesan orang lain dan otomatis dilepas.',
          );
        }
        return stillAvailable;
      });
    } catch {
      // Abaikan gangguan jaringan sesaat saat polling latar belakang
    }
  }, [venue.slug, selectedDate, selectedCourtId]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void refreshSlots();
    }, 10_000);

    const onFocus = () => {
      void refreshSlots();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshSlots]);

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
    setPollingNotice(null);
    setErrorMessage(null);
  }

  function handleChangeCourt(nextCourtId: string) {
    setSelectedCourtId(nextCourtId);
    setSelectedHours([]);
    setPollingNotice(null);
    setErrorMessage(null);
  }

  function toggleHour(hour: number) {
    setErrorMessage(null);
    setPollingNotice(null);
    setSelectedHours((prev) =>
      prev.includes(hour) ? prev.filter((h) => h !== hour) : [...prev, hour].sort((a, b) => a - b),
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

  async function handleCheckoutSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (selectedHours.length === 0 || !activeCourt) {
      setErrorMessage('Pilih minimal satu jam main sebelum melanjutkan.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          venueSlug: venue.slug,
          courtId: activeCourt.id,
          tanggal: selectedDate,
          hours: selectedHours,
          addons: selectedAddons.map((a) => ({ addonId: a.id, qty: a.qty })),
          pemesanNama,
          pemesanNoWa,
          pemesanEmail,
          metode,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        paymentUrl?: string;
        kode?: string;
      };

      if (!response.ok) {
        setErrorMessage(data.error ?? 'Gagal membuat booking. Silakan coba lagi.');
        await refreshSlots();
        setSubmitting(false);
        return;
      }

      if (data.paymentUrl?.startsWith('http')) {
        window.location.assign(data.paymentUrl);
      } else {
        router.push(data.paymentUrl ?? `/pembayaran/${data.kode}`);
      }
    } catch {
      setErrorMessage('Koneksi terputus saat mengunci slot. Silakan coba lagi.');
      setSubmitting(false);
    }
  }

  return (
    <section id="pilih-jadwal" aria-labelledby="pilih-jadwal-heading" className="mt-10">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-8">
          <Card className="p-5 sm:p-6">
            <h2
              id="pilih-jadwal-heading"
              className="font-display text-ink text-[24px] font-extrabold tracking-[-0.5px]"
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

            <form onSubmit={handleCheckoutSubmit} className="mt-4 space-y-4">
              <div className="space-y-3">
                <h3 className="text-ink text-[14px] font-bold">Data pemesan</h3>
                <Input
                  name="pemesanNama"
                  label="Nama lengkap"
                  placeholder="Contoh: Raka Pratama"
                  required
                  value={pemesanNama}
                  onChange={(e) => setPemesanNama(e.target.value)}
                />
                <Input
                  name="pemesanNoWa"
                  label="Nomor WhatsApp"
                  type="tel"
                  placeholder="0812xxxxxxxx"
                  required
                  value={pemesanNoWa}
                  onChange={(e) => setPemesanNoWa(e.target.value)}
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
                <span className="font-display text-ink text-[24px] font-extrabold">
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
    </section>
  );
}
