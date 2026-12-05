'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CloseIcon } from '@/components/ui/icons';
import { Input, Select } from '@/components/ui/input';
import { showToast } from '@/components/ui/toast';
import { cn, formatJam } from '@/lib/format';
import { getSlotOccupancy, type PaymentMethod, type VenueRecord } from '@/lib/store';
import { useDemoState } from '@/lib/store/hooks';
import { createBlock, createWalkIn, MitraError } from '@/lib/store/mitra';
import { formatWibDateLabel } from '@/lib/timezone';

function ModalFrame({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="bg-navy-900/70 fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn('w-full outline-none', wide ? 'max-w-lg' : 'max-w-md')}
      >
        <Card className="max-h-[90dvh] overflow-y-auto p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-ink text-[22px] font-bold">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="rounded-control border-border text-ink hover:bg-bg inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
          {children}
        </Card>
      </div>
    </div>
  );
}

function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-control border-danger-border bg-danger-bg text-danger border px-3 py-2 text-[13px] font-medium"
    >
      {message}
    </p>
  );
}

export interface WalkInModalProps {
  userId: string;
  venue: VenueRecord;
  dates: string[];
  todayStr: string;
  now: Date;
  initialDate: string;
  initialCourtId?: string;
  initialHour?: number;
  onClose: () => void;
}

export function WalkInModal({
  userId,
  venue,
  dates,
  todayStr,
  now,
  initialDate,
  initialCourtId,
  initialHour,
  onClose,
}: WalkInModalProps) {
  const state = useDemoState();
  const courts = venue.courts.filter((c) => c.aktif);
  const hours = Array.from(
    { length: (venue.jamTutup ?? 22) - (venue.jamBuka ?? 6) },
    (_, i) => (venue.jamBuka ?? 6) + i,
  );
  const [courtId, setCourtId] = useState(initialCourtId ?? courts[0]?.id ?? '');
  const [tanggal, setTanggal] = useState(initialDate);
  const [selectedHours, setSelectedHours] = useState<number[]>(
    initialHour !== undefined ? [initialHour] : [],
  );
  const [pemesanNama, setPemesanNama] = useState('');
  const [pemesanNoWa, setPemesanNoWa] = useState('');
  const [metode, setMetode] = useState<PaymentMethod>('tunai');
  const [sudahBayar, setSudahBayar] = useState(true);
  const [bookingRutin, setBookingRutin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const occupied = useMemo(
    () => getSlotOccupancy(state, venue, tanggal, now).get(courtId) ?? new Map(),
    [state, venue, tanggal, now, courtId],
  );

  function toggleHour(h: number) {
    setSelectedHours((prev) =>
      prev.includes(h) ? prev.filter((item) => item !== h) : [...prev, h].sort((a, b) => a - b),
    );
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      const booking = createWalkIn(userId, {
        venueId: venue.id,
        courtId,
        tanggal,
        hours: selectedHours,
        pemesanNama,
        pemesanNoWa,
        metode,
        sudahBayar,
        bookingRutin,
      });
      showToast(`Walk-in ${booking.kode} tersimpan. Slot langsung terisi di halaman pemain.`);
      onClose();
    } catch (err) {
      setError(err instanceof MitraError ? err.message : 'Gagal menyimpan booking walk-in.');
    }
  }

  return (
    <ModalFrame title="Booking walk-in" onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            name="walkin-court"
            label="Lapangan"
            value={courtId}
            onChange={(e) => {
              setCourtId(e.target.value);
              setSelectedHours([]);
            }}
          >
            {courts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nama}
              </option>
            ))}
          </Select>
          <Select
            name="walkin-date"
            label="Tanggal (WIB)"
            value={tanggal}
            onChange={(e) => {
              setTanggal(e.target.value);
              setSelectedHours([]);
            }}
          >
            {dates.map((d) => {
              const label = formatWibDateLabel(d, todayStr);
              return (
                <option key={d} value={d}>
                  {label.shortDay}, {label.shortDate}
                </option>
              );
            })}
          </Select>
        </div>

        <fieldset>
          <legend className="text-ink text-[13px] font-semibold">Pilih jam</legend>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {hours.map((h) => {
              const taken = occupied.has(h);
              const active = selectedHours.includes(h) && !taken;
              return (
                <button
                  key={h}
                  type="button"
                  disabled={taken}
                  aria-pressed={taken ? undefined : active}
                  aria-label={`Jam ${formatJam(h)}${taken ? ', terisi' : ''}`}
                  onClick={() => toggleHour(h)}
                  className={cn(
                    'rounded-control min-h-[44px] border text-[13px]',
                    taken
                      ? 'border-border bg-slot-booked text-muted cursor-not-allowed line-through'
                      : active
                        ? 'border-navy-900 bg-navy-900 text-surface cursor-pointer font-bold'
                        : 'border-border-strong bg-surface text-ink hover:bg-bg cursor-pointer font-semibold',
                  )}
                >
                  {formatJam(h)}
                </button>
              );
            })}
          </div>
        </fieldset>

        <Input
          name="walkin-nama"
          label="Nama pemesan"
          required
          value={pemesanNama}
          onChange={(e) => setPemesanNama(e.target.value)}
          placeholder="Contoh: Budi Santoso"
        />
        <Input
          name="walkin-wa"
          label="Nomor WhatsApp (opsional)"
          type="tel"
          value={pemesanNoWa}
          onChange={(e) => setPemesanNoWa(e.target.value)}
          placeholder="0812xxxxxxxx"
        />
        <Select
          name="walkin-metode"
          label="Metode pembayaran"
          value={metode}
          onChange={(e) => setMetode(e.target.value as PaymentMethod)}
        >
          <option value="tunai">Tunai di lokasi</option>
          <option value="qris">QRIS</option>
          <option value="ewallet">E-Wallet</option>
          <option value="va">Transfer VA</option>
        </Select>

        <div className="space-y-1">
          <label className="text-ink flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[14px]">
            <input
              type="checkbox"
              checked={sudahBayar}
              onChange={(e) => setSudahBayar(e.target.checked)}
              className="accent-navy-900 h-4 w-4"
            />
            Sudah dibayar (tandai lunas)
          </label>
          <label className="text-ink flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[14px]">
            <input
              type="checkbox"
              checked={bookingRutin}
              onChange={(e) => setBookingRutin(e.target.checked)}
              className="accent-navy-900 h-4 w-4"
            />
            Booking rutin (member)
          </label>
        </div>

        <ErrorText message={error} />

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="primary" disabled={selectedHours.length === 0}>
            Simpan walk-in
          </Button>
        </div>
      </form>
    </ModalFrame>
  );
}

export interface BlockSlotModalProps {
  userId: string;
  venue: VenueRecord;
  dates: string[];
  todayStr: string;
  initialDate: string;
  onClose: () => void;
}

export function BlockSlotModal({
  userId,
  venue,
  dates,
  todayStr,
  initialDate,
  onClose,
}: BlockSlotModalProps) {
  const courts = venue.courts.filter((c) => c.aktif);
  const minHour = venue.jamBuka ?? 6;
  const maxHour = venue.jamTutup ?? 22;
  const [courtId, setCourtId] = useState(courts[0]?.id ?? '');
  const [tanggal, setTanggal] = useState(initialDate);
  const [jamMulai, setJamMulai] = useState(minHour);
  const [jamSelesai, setJamSelesai] = useState(Math.min(maxHour, minHour + 2));
  const [alasan, setAlasan] = useState('Perawatan lapangan');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      createBlock(userId, { venueId: venue.id, courtId, tanggal, jamMulai, jamSelesai, alasan });
      showToast('Slot diblokir. Pemain tidak bisa memesan jam tersebut.');
      onClose();
    } catch (err) {
      setError(err instanceof MitraError ? err.message : 'Gagal memblokir slot.');
    }
  }

  return (
    <ModalFrame title="Blokir slot" onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <Select
          name="block-court"
          label="Lapangan"
          value={courtId}
          onChange={(e) => setCourtId(e.target.value)}
        >
          {courts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nama}
            </option>
          ))}
        </Select>
        <Select
          name="block-date"
          label="Tanggal"
          value={tanggal}
          onChange={(e) => setTanggal(e.target.value)}
        >
          {dates.map((d) => {
            const label = formatWibDateLabel(d, todayStr);
            return (
              <option key={d} value={d}>
                {label.shortDay}, {label.shortDate}
              </option>
            );
          })}
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <Select
            name="block-start"
            label="Dari jam"
            value={String(jamMulai)}
            onChange={(e) => {
              const next = Number(e.target.value);
              setJamMulai(next);
              if (jamSelesai <= next) setJamSelesai(next + 1);
            }}
          >
            {Array.from({ length: maxHour - minHour }, (_, i) => minHour + i).map((h) => (
              <option key={h} value={String(h)}>
                {formatJam(h)}
              </option>
            ))}
          </Select>
          <Select
            name="block-end"
            label="Sampai jam"
            value={String(jamSelesai)}
            onChange={(e) => setJamSelesai(Number(e.target.value))}
          >
            {Array.from({ length: maxHour - jamMulai }, (_, i) => jamMulai + i + 1).map((h) => (
              <option key={h} value={String(h)}>
                {formatJam(h)}
              </option>
            ))}
          </Select>
        </div>
        <Input
          name="block-reason"
          label="Alasan blokir"
          required
          value={alasan}
          onChange={(e) => setAlasan(e.target.value)}
          placeholder="Perawatan net / Turnamen internal"
        />
        <ErrorText message={error} />
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="primary">
            Simpan blokir
          </Button>
        </div>
      </form>
    </ModalFrame>
  );
}
