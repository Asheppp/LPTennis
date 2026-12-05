'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { SlotButton, type SlotStatus } from '@/components/ui/slot-button';
import { formatJam, formatRupiah } from '@/lib/format';
import { formatSurfaceLabel } from '@/lib/pricing';
import { formatWibDateLabel } from '@/lib/timezone';
import type { VenueDetailData } from '@/lib/venues';

export interface VenueSchedulePreviewProps {
  venue: VenueDetailData;
  initialDate?: string;
  initialHour?: number | null;
  todayStr: string;
}

/**
 * Bagian Pilih Jadwal & Ringkasan Booking (Tahap 2: pratinjau interaktif slot & harga server).
 * Alur kunci slot 15 menit dan checkout pembayaran akan diaktifkan penuh di Tahap 3.
 */
export function VenueSchedulePreview({
  venue,
  initialDate,
  initialHour = null,
  todayStr,
}: VenueSchedulePreviewProps) {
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

  const activeDay = useMemo(
    () => venue.scheduleDays.find((d) => d.dateStr === selectedDate) ?? venue.scheduleDays[0],
    [venue.scheduleDays, selectedDate],
  );

  const activeCourt = useMemo(
    () => venue.courts.find((c) => c.id === selectedCourtId) ?? venue.courts[0],
    [venue.courts, selectedCourtId],
  );

  const courtSlots = useMemo(() => {
    if (!activeDay || !activeCourt) return [];
    return activeDay.courts.find((c) => c.courtId === activeCourt.id)?.slots ?? [];
  }, [activeDay, activeCourt]);

  // Sesuai DESIGN.md §6.2: ganti tanggal atau lapangan mengosongkan jam yang dipilih
  function handleChangeDate(nextDate: string) {
    setSelectedDate(nextDate);
    setSelectedHours([]);
  }

  function handleChangeCourt(nextCourtId: string) {
    setSelectedCourtId(nextCourtId);
    setSelectedHours([]);
  }

  function toggleHour(hour: number) {
    setSelectedHours((prev) =>
      prev.includes(hour) ? prev.filter((h) => h !== hour) : [...prev, hour].sort((a, b) => a - b),
    );
  }

  const totalCourtFee = courtSlots
    .filter((slot) => selectedHours.includes(slot.hour))
    .reduce((sum, slot) => sum + slot.price, 0);

  const selectedDateLabel = formatWibDateLabel(selectedDate, todayStr);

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
              {venue.scheduleDays.map((day) => {
                const label = formatWibDateLabel(day.dateStr, todayStr);
                return (
                  <Chip
                    key={day.dateStr}
                    active={selectedDate === day.dateStr}
                    onClick={() => handleChangeDate(day.dateStr)}
                  >
                    <span>
                      {label.shortDay}, {label.shortDate}
                    </span>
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
          </Card>
        </div>

        {/* Ringkasan booking sticky di kanan (DESIGN.md §5 & §9.4) */}
        <aside className="lg:sticky lg:top-24 lg:col-span-4">
          <Card className="p-5 sm:p-6">
            <h2 className="font-display text-ink text-[20px] font-bold">Ringkasan booking</h2>

            <dl className="border-border mt-4 space-y-2.5 border-b pb-4 text-[14px]">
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
            </dl>

            <div className="mt-4 flex items-baseline justify-between">
              <span className="text-muted text-[14px] font-medium">Estimasi sewa lapangan</span>
              <span className="font-display text-ink text-[24px] font-extrabold">
                {formatRupiah(totalCourtFee)}
              </span>
            </div>

            <Button
              type="button"
              variant="primary"
              fullWidth
              disabled={selectedHours.length === 0}
              className="mt-5"
            >
              {selectedHours.length === 0 ? 'Pilih jam terlebih dahulu' : 'Lanjut ke Pembayaran'}
            </Button>

            <p className="text-muted mt-3 text-[12px] leading-relaxed">
              Tahap 2 menampilkan jadwal &amp; harga langsung dari server. Penguncian slot 15 menit,
              add-on, pembayaran, dan e-tiket QR akan aktif di Tahap 3.
            </p>
          </Card>
        </aside>
      </div>
    </section>
  );
}
