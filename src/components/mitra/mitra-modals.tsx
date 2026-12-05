'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CloseIcon } from '@/components/ui/icons';
import { Input, Select } from '@/components/ui/input';
import { formatJam } from '@/lib/format';

export interface WalkInModalProps {
  venueId: string;
  selectedDate: string;
  courts: Array<{ id: string; nama: string }>;
  hours: number[];
  initialCourtId?: string;
  initialHour?: number;
  onClose: () => void;
  onSuccess: () => void;
}

export function WalkInModal({
  venueId,
  selectedDate,
  courts,
  hours,
  initialCourtId,
  initialHour,
  onClose,
  onSuccess,
}: WalkInModalProps) {
  const [courtId, setCourtId] = useState(initialCourtId ?? courts[0]?.id ?? '');
  const [tanggal, setTanggal] = useState(selectedDate);
  const [selectedHours, setSelectedHours] = useState<number[]>(
    initialHour !== undefined ? [initialHour] : hours[0] !== undefined ? [hours[0]] : [],
  );
  const [pemesanNama, setPemesanNama] = useState('');
  const [pemesanNoWa, setPemesanNoWa] = useState('');
  const [metode, setMetode] = useState<'tunai' | 'qris' | 'ewallet' | 'va'>('tunai');
  const [sudahBayar, setSudahBayar] = useState(true);
  const [bookingRutin, setBookingRutin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleHour(h: number) {
    setSelectedHours((prev) =>
      prev.includes(h) ? prev.filter((item) => item !== h) : [...prev, h].sort((a, b) => a - b),
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (selectedHours.length === 0) {
      setError('Pilih minimal 1 jam.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/mitra/walk-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          venueId,
          courtId,
          tanggal,
          hours: selectedHours,
          pemesanNama,
          pemesanNoWa,
          metode,
          sudahBayar,
          bookingRutin,
        }),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Gagal menyimpan booking walk-in.');
        setLoading(false);
        return;
      }

      onSuccess();
    } catch {
      setError('Gagal menghubungi server.');
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tambah booking walk-in"
      className="bg-navy-900/70 fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <Card className="max-h-[90dvh] w-full max-w-lg overflow-y-auto p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-ink text-[22px] font-bold">Booking Walk-in</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal walk-in"
            className="rounded-control border-border text-ink hover:bg-bg inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <Select
            name="walkin-court"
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

          <Input
            name="walkin-date"
            label="Tanggal (WIB)"
            type="date"
            required
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
          />

          <div>
            <p className="text-ink text-[13px] font-semibold">Pilih jam</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {hours.map((h) => {
                const active = selectedHours.includes(h);
                return (
                  <button
                    key={h}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleHour(h)}
                    className={
                      active
                        ? 'rounded-control border-navy-900 bg-navy-900 text-surface min-h-[44px] cursor-pointer border text-[13px] font-bold'
                        : 'rounded-control border-border-strong bg-surface text-ink hover:bg-bg min-h-[44px] cursor-pointer border text-[13px] font-semibold'
                    }
                  >
                    {formatJam(h)}
                  </button>
                );
              })}
            </div>
          </div>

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
            label="Nomor WhatsApp / Telepon"
            required
            value={pemesanNoWa}
            onChange={(e) => setPemesanNoWa(e.target.value)}
            placeholder="0812xxxxxxxx"
          />

          <Select
            name="walkin-metode"
            label="Metode pembayaran"
            value={metode}
            onChange={(e) => setMetode(e.target.value as 'tunai' | 'qris' | 'ewallet' | 'va')}
          >
            <option value="tunai">Tunai di lokasi</option>
            <option value="qris">QRIS</option>
            <option value="ewallet">E-Wallet</option>
            <option value="va">Transfer VA</option>
          </Select>

          <div className="space-y-2">
            <label className="text-ink flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[14px]">
              <input
                type="checkbox"
                checked={sudahBayar}
                onChange={(e) => setSudahBayar(e.target.checked)}
                className="accent-navy-900 h-4 w-4"
              />
              Tandai langsung sebagai Lunas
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

          {error ? (
            <p
              role="alert"
              className="rounded-control border-danger-border bg-danger-bg text-danger border px-3 py-2 text-[13px] font-medium"
            >
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? 'Menyimpan...' : 'Simpan Booking Walk-in'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export interface BlockSlotModalProps {
  venueId: string;
  selectedDate: string;
  courts: Array<{ id: string; nama: string }>;
  hours: number[];
  onClose: () => void;
  onSuccess: () => void;
}

export function BlockSlotModal({
  venueId,
  selectedDate,
  courts,
  hours,
  onClose,
  onSuccess,
}: BlockSlotModalProps) {
  const minHour = hours[0] ?? 6;
  const maxHour = (hours[hours.length - 1] ?? 21) + 1;

  const [courtId, setCourtId] = useState(courts[0]?.id ?? '');
  const [tanggal, setTanggal] = useState(selectedDate);
  const [jamMulai, setJamMulai] = useState(minHour);
  const [jamSelesai, setJamSelesai] = useState(Math.min(maxHour, minHour + 2));
  const [alasan, setAlasan] = useState('Perawatan lapangan');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/mitra/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          venueId,
          courtId,
          tanggal,
          jamMulai,
          jamSelesai,
          alasan,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Gagal memblokir slot.');
        setLoading(false);
        return;
      }
      onSuccess();
    } catch {
      setError('Gagal menghubungi server.');
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Blokir slot lapangan"
      className="bg-navy-900/70 fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <Card className="w-full max-w-md p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-ink text-[22px] font-bold">Blokir Slot</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal blokir slot"
            className="rounded-control border-border text-ink hover:bg-bg inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center border"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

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

          <Input
            name="block-date"
            label="Tanggal"
            type="date"
            required
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-3">
            <Select
              name="block-start"
              label="Dari jam"
              value={String(jamMulai)}
              onChange={(e) => setJamMulai(Number(e.target.value))}
            >
              {hours.map((h) => (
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
              {Array.from({ length: maxHour - minHour }, (_, i) => minHour + i + 1).map((h) => (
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

          {error ? (
            <p
              role="alert"
              className="rounded-control border-danger-border bg-danger-bg text-danger border px-3 py-2 text-[13px] font-medium"
            >
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? 'Memblokir...' : 'Simpan Blokir'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
