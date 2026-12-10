'use client';

import { useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ajukanBookingAction } from '@/app/booking/actions';
import { Turnstile } from '@/components/booking/turnstile';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { SlotButton, type SlotStatus } from '@/components/ui/slot-button';
import { MobileScheduleBar } from '@/components/venue/mobile-schedule-bar';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { idAnalitik, track } from '@/lib/analytics/klien';
import { useSesi } from '@/lib/auth/sesi-klien';
import {
  DURASI_MAKS,
  formatRentangJam,
  normalisasiWa,
  pilihanDurasi,
  sesuaikanDurasi,
} from '@/lib/booking-wa';
import { cn, formatRupiah } from '@/lib/format';
import { formatSurfaceLabel } from '@/lib/pricing';
import { useJadwalRealtime } from '@/lib/store/jadwal-realtime';
import { isKatalogSupabase } from '@/lib/store/katalog';
import { formatWibDateLabel } from '@/lib/timezone';
import type { VenueDetailData } from '@/lib/venues';

export interface VenueBookingSectionProps {
  venue: VenueDetailData;
  initialDate?: string;
  initialHour?: number | null;
  todayStr: string;
}

/** id tombol "Booking Sekarang"; bar bawah HP disembunyikan selama tombol ini terlihat. */
const BOOKING_BUTTON_ID = 'booking-submit-button';

interface FieldErrors {
  nama?: string;
  noWa?: string;
  setuju?: string;
}

function validasi(nama: string, noWa: string, setuju: boolean): FieldErrors {
  const errors: FieldErrors = {};
  const n = nama.trim();
  if (n.length === 0) errors.nama = 'Isi nama lengkap pemesan.';
  else if (n.length < 2) errors.nama = 'Nama pemesan minimal 2 karakter.';
  if (noWa.trim().length === 0) errors.noWa = 'Isi nomor WhatsApp untuk konfirmasi booking.';
  else if (!normalisasiWa(noWa))
    errors.noWa = 'Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890.';
  if (!setuju) errors.setuju = 'Centang persetujuan supaya booking bisa diproses.';
  return errors;
}

/**
 * Pilih jadwal → jam mulai + durasi → tambahan → data pemesan → Booking Sekarang
 * (PRD v0.5 §1.3, F-06–F-10, PROMPT-BOOKING-WA bagian 3). Pembayaran tidak di website: setelah
 * booking diajukan, pemain diarahkan ke halaman konfirmasi WhatsApp.
 */
export function VenueBookingSection({
  venue,
  initialDate,
  initialHour = null,
  todayStr,
}: VenueBookingSectionProps) {
  const router = useRouter();
  const reducedMotion = usePrefersReducedMotion();
  const { user } = useSesi();
  const autofill = user?.autofill ?? null;
  const bookingAktif = isKatalogSupabase();
  const courtIds = useMemo(() => venue.courts.map((c) => c.id), [venue.courts]);
  const segarkanJadwal = useJadwalRealtime(venue.id, courtIds);

  const scheduleDays = venue.scheduleDays;
  const validInitialDate = scheduleDays.some((d) => d.dateStr === initialDate)
    ? initialDate!
    : (scheduleDays[0]?.dateStr ?? todayStr);

  const [selectedDate, setSelectedDate] = useState(validInitialDate);
  const [selectedCourtId, setSelectedCourtId] = useState(venue.courts[0]?.id ?? '');
  const [jamMulaiDipilih, setJamMulai] = useState<number | null>(() => {
    if (initialHour === null) return null;
    const court = scheduleDays
      .find((d) => d.dateStr === validInitialDate)
      ?.courts.find((c) => c.courtId === (venue.courts[0]?.id ?? ''));
    const slot = court?.slots.find((s) => s.hour === initialHour);
    return slot && slot.status !== 'booked' ? initialHour : null;
  });
  const [durasiDipilih, setDurasi] = useState(1);
  const [addonQty, setAddonQty] = useState<Record<string, number>>({});
  const [namaInput, setNama] = useState<string | null>(null);
  const [noWaInput, setNoWa] = useState<string | null>(null);
  const [emailInput, setEmail] = useState<string | null>(null);
  const nama = namaInput ?? autofill?.nama ?? '';
  const noWa =
    noWaInput ??
    (autofill?.noWa
      ? autofill.noWa.startsWith('62')
        ? `0${autofill.noWa.slice(2)}`
        : autofill.noWa
      : '');
  const email = emailInput ?? autofill?.email ?? '';
  const [setuju, setSetuju] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [turnstileGagal, setTurnstileGagal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const namaRef = useRef<HTMLInputElement | null>(null);
  const noWaRef = useRef<HTMLInputElement | null>(null);
  const setujuRef = useRef<HTMLInputElement | null>(null);
  const slotDicatat = useRef(false);
  const checkoutDicatat = useRef(false);

  const activeDay = scheduleDays.find((d) => d.dateStr === selectedDate) ?? scheduleDays[0];
  const activeCourt = venue.courts.find((c) => c.id === selectedCourtId) ?? venue.courts[0];
  const courtSlots = useMemo(
    () => activeDay?.courts.find((c) => c.courtId === activeCourt?.id)?.slots ?? [],
    [activeDay, activeCourt],
  );

  // Jam mulai yang baru saja terisi (Realtime) otomatis dilepas.
  const jamMulaiTerisi =
    jamMulaiDipilih !== null &&
    courtSlots.find((s) => s.hour === jamMulaiDipilih)?.status !== 'empty' &&
    courtSlots.find((s) => s.hour === jamMulaiDipilih)?.status !== 'prime';
  const jamMulai = jamMulaiTerisi ? null : jamMulaiDipilih;

  const durasiList = useMemo(
    () => pilihanDurasi(courtSlots, jamMulai, venue.jamTutup),
    [courtSlots, jamMulai, venue.jamTutup],
  );
  const durasi = jamMulai === null ? durasiDipilih : sesuaikanDurasi(durasiList, durasiDipilih);
  const jamTerpilih =
    jamMulai === null ? [] : Array.from({ length: durasi }, (_, i) => jamMulai + i);

  const sewa = courtSlots
    .filter((s) => jamTerpilih.includes(s.hour))
    .reduce((sum, s) => sum + s.price, 0);
  const tambahanDipilih = venue.addons
    .map((a) => ({ ...a, qty: addonQty[a.id] ?? 0 }))
    .filter((a) => a.qty > 0);
  const totalTambahan = tambahanDipilih.reduce((sum, a) => sum + a.harga * a.qty, 0);
  const perkiraan = sewa + totalTambahan;
  const tanggalLabel = formatWibDateLabel(selectedDate, todayStr);
  const pemberitahuan =
    notice ??
    (jamMulaiTerisi
      ? 'Jam yang kamu pilih baru saja diambil orang lain dan otomatis dilepas.'
      : null);

  function gantiTanggal(next: string) {
    setSelectedDate(next);
    setJamMulai(null);
    setErrorMessage(null);
    setNotice(null);
  }

  function gantiLapangan(next: string) {
    setSelectedCourtId(next);
    setJamMulai(null);
    setErrorMessage(null);
    setNotice(null);
  }

  function pilihJamMulai(hour: number) {
    setErrorMessage(null);
    setNotice(null);
    const memilih = jamMulai !== hour;
    setJamMulai(memilih ? hour : null);
    if (memilih && !slotDicatat.current) {
      slotDicatat.current = true;
      track('slot_select', {
        venueId: venue.id,
        properti: { tanggal: selectedDate, jam: hour, lapangan: activeCourt?.nama ?? null },
      });
    }
  }

  function ubahAddon(addonId: string, delta: number) {
    setAddonQty((prev) => ({
      ...prev,
      [addonId]: Math.max(0, Math.min(10, (prev[addonId] ?? 0) + delta)),
    }));
  }

  function fokus(input: HTMLInputElement | null) {
    if (!input) return;
    input.scrollIntoView?.({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
    input.focus({ preventScroll: true });
  }

  function keJadwal() {
    const target = document.getElementById('pilih-jadwal-heading');
    target?.scrollIntoView?.({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
    target?.focus({ preventScroll: true });
  }

  /** Satu-satunya aksi booking: tombol di ringkasan dan tombol di bar bawah HP. */
  async function ajukan() {
    if (submitting || !bookingAktif) return;
    if (jamMulai === null || !activeCourt) {
      setErrorMessage('Pilih jam mulai dulu.');
      keJadwal();
      return;
    }
    const errors = validasi(nama, noWa, setuju);
    setFieldErrors(errors);
    if (errors.nama || errors.noWa || errors.setuju) {
      setErrorMessage(null);
      fokus(errors.nama ? namaRef.current : errors.noWa ? noWaRef.current : setujuRef.current);
      return;
    }
    if (!turnstileToken) {
      setErrorMessage(
        turnstileGagal
          ? 'Pemeriksaan keamanan tidak bisa dimuat. Periksa koneksi lalu muat ulang halaman.'
          : 'Tunggu pemeriksaan keamanan selesai (beberapa detik), lalu tekan lagi.',
      );
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    const anonim = idAnalitik();
    const hasil = await ajukanBookingAction({
      venueId: venue.id,
      venueSlug: venue.slug,
      courtId: activeCourt.id,
      tanggal: selectedDate,
      jamMulai,
      durasi,
      nama,
      noWa,
      email,
      setuju,
      tambahan: tambahanDipilih.map((a) => ({ addonId: a.id, qty: a.qty })),
      turnstileToken,
      visitorId: anonim?.visitorId ?? null,
      sessionId: anonim?.sessionId ?? null,
    });
    // Token Turnstile hanya berlaku sekali.
    setTurnstileReset((n) => n + 1);

    if (hasil.ok) {
      router.push(`/booking/${hasil.kode}?t=${encodeURIComponent(hasil.aksesToken)}`);
      return;
    }
    setSubmitting(false);
    if (hasil.kode === 'JAM_SUDAH_DIAMBIL') {
      setJamMulai(null);
      setNotice(hasil.pesan);
      await segarkanJadwal();
      keJadwal();
      return;
    }
    setErrorMessage(hasil.pesan);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void ajukan();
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
                    onClick={() => gantiTanggal(day.dateStr)}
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
                  onClick={() => gantiLapangan(court.id)}
                >
                  {court.nama} · {formatSurfaceLabel(court.permukaan)} ·{' '}
                  {court.indoor ? 'Indoor' : 'Outdoor'}
                </Chip>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-ink text-[20px] font-bold">3. Pilih jam mulai</h3>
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

            {pemberitahuan ? (
              <div
                role="status"
                className="rounded-control border-danger-border bg-danger-bg text-danger mt-3 border px-3.5 py-2.5 text-[13px] font-medium"
              >
                {pemberitahuan}
              </div>
            ) : null}

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {courtSlots.map((slot) => {
                const status: SlotStatus =
                  slot.status === 'booked'
                    ? 'booked'
                    : jamTerpilih.includes(slot.hour)
                      ? 'selected'
                      : slot.status;
                return (
                  <SlotButton
                    key={slot.hour}
                    hour={slot.hour}
                    price={slot.price}
                    status={status}
                    onClick={() => pilihJamMulai(slot.hour)}
                  />
                );
              })}
            </div>

            <h3 className="font-display text-ink mt-7 text-[20px] font-bold">4. Durasi main</h3>
            <p className="text-muted mt-1 text-[14px]">
              {jamMulai === null
                ? `Pilih jam mulai dulu. Maksimal ${DURASI_MAKS} jam.`
                : `Mulai ${formatRentangJam(jamMulai, durasi)}.`}
            </p>
            <div
              className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
              role="group"
              aria-label="Durasi main"
            >
              {durasiList.map((p) => {
                const aktif = jamMulai !== null && p.durasi === durasi;
                return (
                  <button
                    key={p.durasi}
                    type="button"
                    disabled={!p.boleh}
                    aria-pressed={p.boleh ? aktif : undefined}
                    aria-label={`${p.durasi} jam${p.alasan ? `, tidak bisa: ${p.alasan}` : ''}`}
                    onClick={() => setDurasi(p.durasi)}
                    className={cn(
                      'rounded-control duration-fast flex min-h-[56px] flex-col items-start justify-center border px-3 py-2 text-left transition-colors',
                      aktif
                        ? 'border-navy-900 bg-navy-900 text-surface'
                        : p.boleh
                          ? 'border-slot-empty-border bg-surface text-ink hover:border-navy-600 hover:bg-bg cursor-pointer'
                          : 'border-border bg-bg text-muted cursor-not-allowed',
                    )}
                  >
                    <span className="text-[15px] font-bold">{p.durasi} jam</span>
                    {p.alasan && jamMulai !== null ? (
                      <span className="text-[11px] font-medium">{p.alasan}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {venue.addons.length > 0 ? (
              <div className="border-border mt-8 border-t pt-6">
                <h3 className="font-display text-ink text-[20px] font-bold">
                  5. Tambahan (opsional)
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
                            onClick={() => ubahAddon(addon.id, -1)}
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
                            onClick={() => ubahAddon(addon.id, 1)}
                            disabled={qty >= 10}
                            aria-label={`Tambah ${addon.nama}`}
                            className="rounded-control border-border-strong bg-surface text-ink inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border text-[18px] font-bold hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-40"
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
                <dd className="text-ink text-right font-semibold">{tanggalLabel.fullLabel}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Jam</dt>
                <dd className="text-ink text-right font-semibold" data-testid="summary-jam">
                  {jamMulai === null
                    ? 'Belum dipilih'
                    : `${formatRentangJam(jamMulai, durasi)} (${durasi} jam)`}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Sewa lapangan</dt>
                <dd className="text-ink text-right font-semibold">{formatRupiah(sewa)}</dd>
              </div>
              {totalTambahan > 0 ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Tambahan</dt>
                  <dd className="text-ink text-right font-semibold">
                    {formatRupiah(totalTambahan)}
                  </dd>
                </div>
              ) : null}
            </dl>

            {bookingAktif ? (
              <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
                <div className="space-y-3">
                  <h3 className="text-ink text-[14px] font-bold">Data pemesan</h3>
                  {autofill ? (
                    <p className="text-muted text-[12px]">
                      Diisi otomatis dari akunmu — bisa diubah bila memesan untuk orang lain.
                    </p>
                  ) : (
                    <p className="text-muted text-[12px]">
                      Tanpa perlu akun — cukup nama dan nomor WhatsApp aktif.
                    </p>
                  )}
                  <Input
                    ref={namaRef}
                    name="pemesanNama"
                    label="Nama lengkap"
                    placeholder="Contoh: Raka Pratama"
                    required
                    autoComplete="name"
                    value={nama}
                    error={fieldErrors.nama}
                    onFocus={() => {
                      if (checkoutDicatat.current) return;
                      checkoutDicatat.current = true;
                      track('checkout_start', {
                        venueId: venue.id,
                        properti: { tanggal: selectedDate, jam: jamMulai, durasi },
                      });
                    }}
                    onChange={(e) => {
                      setNama(e.target.value);
                      if (fieldErrors.nama) setFieldErrors((p) => ({ ...p, nama: undefined }));
                    }}
                  />
                  <Input
                    ref={noWaRef}
                    name="pemesanNoWa"
                    label="Nomor WhatsApp"
                    type="tel"
                    inputMode="tel"
                    placeholder="0812xxxxxxxx"
                    required
                    autoComplete="tel"
                    value={noWa}
                    error={fieldErrors.noWa}
                    helperText="Admin mengonfirmasi booking dan mengirim cara bayar ke nomor ini."
                    onChange={(e) => {
                      setNoWa(e.target.value);
                      if (fieldErrors.noWa) setFieldErrors((p) => ({ ...p, noWa: undefined }));
                    }}
                  />
                  <Input
                    name="pemesanEmail"
                    label="Email (opsional)"
                    type="email"
                    placeholder="nama@email.com"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div>
                  <label className="text-ink flex min-h-[44px] cursor-pointer items-start gap-2.5 text-[13px] leading-relaxed">
                    <input
                      ref={setujuRef}
                      type="checkbox"
                      name="persetujuan"
                      checked={setuju}
                      aria-invalid={fieldErrors.setuju ? true : undefined}
                      aria-describedby={fieldErrors.setuju ? 'persetujuan-error' : undefined}
                      onChange={(e) => {
                        setSetuju(e.target.checked);
                        if (fieldErrors.setuju)
                          setFieldErrors((p) => ({ ...p, setuju: undefined }));
                      }}
                      className="accent-navy-900 mt-1 h-5 w-5 shrink-0"
                    />
                    <span>
                      Saya setuju nama, nomor WhatsApp, dan email dipakai untuk memproses booking
                      ini, sesuai{' '}
                      <Link
                        href="/kebijakan-privasi"
                        target="_blank"
                        className="font-semibold text-blue-600 underline underline-offset-2"
                      >
                        Kebijakan Privasi
                      </Link>
                      .
                    </span>
                  </label>
                  {fieldErrors.setuju ? (
                    <p
                      id="persetujuan-error"
                      role="alert"
                      className="text-danger mt-1 text-[13px] font-medium"
                    >
                      {fieldErrors.setuju}
                    </p>
                  ) : null}
                </div>

                <Turnstile
                  onToken={setTurnstileToken}
                  resetKey={turnstileReset}
                  onGagalMuat={() => setTurnstileGagal(true)}
                />

                <div className="border-border flex items-baseline justify-between border-t pt-3">
                  <span className="text-muted text-[14px] font-medium">Perkiraan total</span>
                  <span
                    className="font-display text-ink text-[24px] font-extrabold"
                    data-testid="summary-total"
                  >
                    {formatRupiah(perkiraan)}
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
                  id={BOOKING_BUTTON_ID}
                  type="submit"
                  variant="primary"
                  fullWidth
                  disabled={jamMulai === null || submitting}
                >
                  {submitting
                    ? 'Mengirim booking...'
                    : jamMulai === null
                      ? 'Pilih jam mulai dulu'
                      : 'Booking Sekarang'}
                </Button>

                <p className="text-muted text-[12px] leading-relaxed">
                  Belum bayar di sini. Setelah booking diajukan, jam ditahan sementara dan kamu
                  mengirim konfirmasi ke admin lewat WhatsApp. Harga final dan cara bayar
                  dikonfirmasi admin.
                </p>
              </form>
            ) : (
              <p
                role="status"
                className="rounded-control border-border bg-bg text-muted mt-4 border px-3.5 py-3 text-[13px] leading-relaxed"
              >
                Booking online belum aktif (mode prototipe tanpa Supabase). Jadwal di atas hanya
                contoh.
              </p>
            )}
          </Card>
        </aside>
      </div>

      <MobileScheduleBar
        startingPrice={venue.startingPrice}
        selection={
          jamMulai !== null && activeCourt
            ? { durasi, courtName: activeCourt.nama, perkiraan }
            : null
        }
        submitting={submitting}
        onBook={() => void ajukan()}
        onPickSchedule={keJadwal}
        submitButtonId={BOOKING_BUTTON_ID}
        bookingNonaktif={!bookingAktif}
      />
    </section>
  );
}
