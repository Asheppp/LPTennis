'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { showToast } from '@/components/ui/toast';
import { cn, formatRupiah } from '@/lib/format';
import { addDaysToWibDateString, formatWibDateLabel, getWibTodayString } from '@/lib/timezone';
import type { JadwalHari, RingkasanHari, VenueMitra } from '@/lib/mitra/data';
import {
  blokirSlotAction,
  checkInAction,
  hapusBlokirAction,
  walkInAction,
} from '@/app/mitra/actions';
import { HitungMundur, STATUS_SLOT, labelJam } from './bersama';

export interface PropsTabJadwal {
  venue: VenueMitra;
  jadwal: JadwalHari;
  ringkasan: RingkasanHari;
}

export function TabJadwal({ venue, jadwal, ringkasan }: PropsTabJadwal) {
  const router = useRouter();
  const hariIni = getWibTodayString();
  const tujuhHari = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysToWibDateString(hariIni, i)),
    [hariIni],
  );

  const [walkIn, setWalkIn] = useState<{ courtId: string; jam: number } | null>(null);
  const [blokirOpen, setBlokirOpen] = useState(false);
  const [kodeCheckIn, setKodeCheckIn] = useState('');
  const [errorCheckIn, setErrorCheckIn] = useState<string | null>(null);
  const [memproses, setMemproses] = useState(false);

  const totalSlot = jadwal.lapangan.reduce((n, l) => n + l.slot.length, 0);
  const terisi = jadwal.lapangan.reduce(
    (n, l) => n + l.slot.filter((s) => s.status !== 'kosong' && s.status !== 'lewat').length,
    0,
  );
  const okupansi = totalSlot > 0 ? Math.round((terisi / totalSlot) * 100) : 0;

  async function handleCheckIn(e: FormEvent) {
    e.preventDefault();
    setErrorCheckIn(null);
    if (!kodeCheckIn.trim()) {
      setErrorCheckIn('Masukkan kode booking dulu.');
      return;
    }
    setMemproses(true);
    const hasil = await checkInAction(kodeCheckIn);
    setMemproses(false);
    if (!hasil.ok) {
      setErrorCheckIn(hasil.pesan);
      return;
    }
    setKodeCheckIn('');
    showToast(
      hasil.sudahPernah
        ? `${hasil.nama} sudah check-in sebelumnya.`
        : `Check-in berhasil: ${hasil.nama} (jam ${labelJam(hasil.jamMulai)}).`,
      'success',
    );
    router.refresh();
  }

  async function bukaBlokir(id: string) {
    const hasil = await hapusBlokirAction(id);
    if (!hasil.ok) {
      showToast(hasil.pesan, 'danger');
      return;
    }
    showToast('Blokir dibuka. Slot bisa dipesan lagi.', 'success');
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Tanggal jadwal (WIB)">
        {tujuhHari.map((d) => {
          const label = formatWibDateLabel(d, hariIni);
          return (
            <Link
              key={d}
              href={`/mitra?venue=${venue.id}&tab=jadwal&tanggal=${d}`}
              aria-current={d === jadwal.tanggal ? 'date' : undefined}
            >
              <Chip active={d === jadwal.tanggal}>
                {label.shortDay}, {label.shortDate}
              </Chip>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          ['Booking tanggal ini', String(ringkasan.bookingCount)],
          ['Okupansi jam', `${okupansi}%`],
          ['Pendapatan lunas', formatRupiah(ringkasan.revenue)],
          ['Menunggu pembayaran', String(ringkasan.waitingCount)],
        ].map(([label, nilai]) => (
          <Card key={label} size="sm" className="p-4">
            <p className="text-muted text-[13px] font-medium">{label}</p>
            <p className="font-display text-ink mt-1 text-[22px] font-extrabold sm:text-[26px]">
              {nilai}
            </p>
          </Card>
        ))}
      </div>

      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-ink text-[20px] font-bold">
              Papan jadwal · {formatWibDateLabel(jadwal.tanggal).fullLabel}
            </h2>
            <p className="text-muted text-[13px]">
              Klik sel kosong untuk mencatat walk-in, klik sel diblokir untuk membukanya.
            </p>
          </div>
          <Button type="button" variant="secondary" onClick={() => setBlokirOpen(true)}>
            Blokir slot
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-[12px] font-semibold">
          {(['lunas', 'bayar', 'konfirmasi', 'diblokir', 'kosong'] as const).map((k) => (
            <span
              key={k}
              className="rounded-pill border-border inline-flex items-center gap-1.5 border px-2.5 py-1"
            >
              <span
                className={cn('border-border h-3 w-3 rounded-xs border', STATUS_SLOT[k].className)}
              />
              {STATUS_SLOT[k].label}
            </span>
          ))}
        </div>

        <div
          className="relative mt-4 overflow-x-auto pb-2"
          tabIndex={0}
          role="region"
          aria-label="Papan jadwal lapangan, bisa digeser menyamping"
        >
          <table className="w-full border-collapse text-left text-[12px]">
            <caption className="sr-only">Jadwal lapangan per jam untuk {jadwal.tanggal}</caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  className="bg-surface text-ink sticky left-0 z-10 py-2 pr-3 font-bold"
                >
                  Lapangan
                </th>
                {Array.from(
                  { length: Math.max(jadwal.jamTutup - jadwal.jamBuka, 0) },
                  (_, i) => jadwal.jamBuka + i,
                ).map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="text-muted px-1 py-2 text-center font-semibold"
                  >
                    {labelJam(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {jadwal.lapangan.map((lapangan) => (
                <tr key={lapangan.id}>
                  <th
                    scope="row"
                    className="bg-surface text-ink sticky left-0 z-10 py-2.5 pr-3 font-semibold whitespace-nowrap"
                  >
                    {lapangan.nama}
                  </th>
                  {lapangan.slot.map((slot) => {
                    const gaya = STATUS_SLOT[slot.status];
                    const bisaKlik = slot.status === 'kosong' || slot.status === 'diblokir';
                    const keterangan = `${lapangan.nama} jam ${labelJam(slot.jam)}: ${gaya.label}${
                      slot.pemesan ? `, ${slot.pemesan} (${slot.kode})` : ''
                    }${slot.blokAlasan ? `, ${slot.blokAlasan}` : ''}`;
                    const isi = (
                      <>
                        <span className="max-w-[80px] truncate">{gaya.label}</span>
                        {slot.pemesan ? (
                          <span className="max-w-[80px] truncate font-normal">{slot.pemesan}</span>
                        ) : null}
                      </>
                    );
                    return (
                      <td key={slot.jam} className="p-1">
                        {bisaKlik ? (
                          <button
                            type="button"
                            title={keterangan}
                            aria-label={`${keterangan}. ${slot.status === 'kosong' ? 'Tambah walk-in' : 'Buka blokir'}`}
                            onClick={() =>
                              slot.status === 'kosong'
                                ? setWalkIn({ courtId: lapangan.id, jam: slot.jam })
                                : slot.blokId && void bukaBlokir(slot.blokId)
                            }
                            className={cn(
                              'rounded-control flex min-h-[44px] w-full min-w-[64px] cursor-pointer flex-col items-center justify-center border px-1.5 py-1 text-center font-semibold',
                              gaya.className,
                            )}
                          >
                            {isi}
                          </button>
                        ) : (
                          <div
                            title={keterangan}
                            aria-label={keterangan}
                            className={cn(
                              'rounded-control flex min-h-[44px] w-full min-w-[64px] flex-col items-center justify-center border px-1.5 py-1 text-center font-semibold',
                              gaya.className,
                            )}
                          >
                            {isi}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-4 sm:p-6">
        <h2 className="font-display text-ink text-[20px] font-bold">Check-in pemain</h2>
        <p className="text-muted text-[13px]">
          Ketik kode booking (atau tempel isi QR e-tiket). Check-in hanya untuk booking lunas hari
          ini.
        </p>
        <form onSubmit={handleCheckIn} className="mt-3 flex flex-wrap items-end gap-2">
          <div className="w-full sm:w-64">
            <Input
              name="kode-checkin"
              label="Kode booking"
              value={kodeCheckIn}
              onChange={(e) => setKodeCheckIn(e.target.value.toUpperCase())}
              placeholder="LPT-XXXXX"
              error={errorCheckIn ?? undefined}
            />
          </div>
          <Button type="submit" variant="primary" disabled={memproses}>
            {memproses ? 'Memeriksa...' : 'Check-in'}
          </Button>
        </form>
      </Card>

      {walkIn ? (
        <ModalWalkIn
          venue={venue}
          lapangan={jadwal.lapangan.map((l) => ({ id: l.id, nama: l.nama }))}
          tanggal={jadwal.tanggal}
          preset={walkIn}
          jamBuka={jadwal.jamBuka}
          jamTutup={jadwal.jamTutup}
          onTutup={() => setWalkIn(null)}
          onSukses={() => {
            setWalkIn(null);
            router.refresh();
          }}
        />
      ) : null}

      {blokirOpen ? (
        <ModalBlokir
          lapangan={jadwal.lapangan.map((l) => ({ id: l.id, nama: l.nama }))}
          tanggal={jadwal.tanggal}
          jamBuka={jadwal.jamBuka}
          jamTutup={jadwal.jamTutup}
          onTutup={() => setBlokirOpen(false)}
          onSukses={() => {
            setBlokirOpen(false);
            router.refresh();
          }}
        />
      ) : null}

      <p className="text-muted text-[12px]">
        Booking yang menunggu konfirmasi/bayar dilihat di{' '}
        <Link href={`/mitra?venue=${venue.id}&tab=antrian`} className="font-semibold text-blue-600">
          Antrian konfirmasi
        </Link>
        . Batas waktu tiap booking: <HitungMundur target={null} />
      </p>
    </div>
  );
}

function ModalWalkIn({
  venue,
  lapangan,
  tanggal,
  preset,
  jamBuka,
  jamTutup,
  onTutup,
  onSukses,
}: {
  venue: VenueMitra;
  lapangan: Array<{ id: string; nama: string }>;
  tanggal: string;
  preset: { courtId: string; jam: number };
  jamBuka: number;
  jamTutup: number;
  onTutup: () => void;
  onSukses: () => void;
}) {
  const [courtId, setCourtId] = useState(preset.courtId);
  const [jam, setJam] = useState(preset.jam);
  const [durasi, setDurasi] = useState(1);
  const [nama, setNama] = useState('');
  const [noWa, setNoWa] = useState('');
  const [metode, setMetode] = useState('tunai');
  const [referensi, setReferensi] = useState('');
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMengirim(true);
    const hasil = await walkInAction({
      courtId,
      tanggal,
      jamMulai: jam,
      durasi,
      nama,
      noWa,
      metode,
      referensi,
      catatan,
    });
    setMengirim(false);
    if (!hasil.ok) {
      setError(hasil.jamBentrok ? `${hasil.pesan} (jam ${hasil.jamBentrok})` : hasil.pesan);
      return;
    }
    showToast(`Walk-in tercatat: ${hasil.kode} · ${formatRupiah(hasil.total)}`, 'success');
    onSukses();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-walkin"
        className="bg-surface rounded-t-card-lg sm:rounded-card-lg max-h-[92dvh] w-full max-w-lg overflow-y-auto p-5"
      >
        <h2 id="judul-walkin" className="font-display text-ink text-[20px] font-bold">
          Booking walk-in · {venue.nama}
        </h2>
        <p className="text-muted text-[13px]">{formatWibDateLabel(tanggal).fullLabel}</p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Lapangan
              <select
                value={courtId}
                onChange={(e) => setCourtId(e.target.value)}
                className="rounded-control border-border-strong min-h-[44px] border px-3"
              >
                {lapangan.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nama}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Jam mulai
              <select
                value={jam}
                onChange={(e) => setJam(Number(e.target.value))}
                className="rounded-control border-border-strong min-h-[44px] border px-3"
              >
                {Array.from({ length: Math.max(jamTutup - jamBuka, 0) }, (_, i) => jamBuka + i).map(
                  (h) => (
                    <option key={h} value={h}>
                      {labelJam(h)}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Durasi
            <select
              value={durasi}
              onChange={(e) => setDurasi(Number(e.target.value))}
              className="rounded-control border-border-strong min-h-[44px] border px-3"
            >
              {[1, 2, 3, 4].map((d) => (
                <option key={d} value={d}>
                  {d} jam
                </option>
              ))}
            </select>
          </label>

          <Input
            name="walkin-nama"
            label="Nama pemesan"
            required
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Nama pemesan"
          />
          <Input
            name="walkin-wa"
            label="Nomor WhatsApp"
            required
            inputMode="tel"
            value={noWa}
            onChange={(e) => setNoWa(e.target.value)}
            placeholder="0812-3456-7890"
          />
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Metode bayar
              <select
                value={metode}
                onChange={(e) => setMetode(e.target.value)}
                className="rounded-control border-border-strong min-h-[44px] border px-3"
              >
                <option value="tunai">Tunai</option>
                <option value="transfer">Transfer</option>
                <option value="qris">QRIS</option>
                <option value="lainnya">Lainnya</option>
              </select>
            </label>
            <Input
              name="walkin-referensi"
              label="Referensi (opsional)"
              value={referensi}
              onChange={(e) => setReferensi(e.target.value)}
            />
          </div>
          <Input
            name="walkin-catatan"
            label="Catatan (opsional)"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
          />

          {error ? (
            <p role="alert" className="text-danger text-[13px] font-medium">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="submit" variant="primary" disabled={mengirim}>
              {mengirim ? 'Menyimpan...' : 'Simpan & tandai lunas'}
            </Button>
            <Button type="button" variant="secondary" onClick={onTutup}>
              Batal
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalBlokir({
  lapangan,
  tanggal,
  jamBuka,
  jamTutup,
  onTutup,
  onSukses,
}: {
  lapangan: Array<{ id: string; nama: string }>;
  tanggal: string;
  jamBuka: number;
  jamTutup: number;
  onTutup: () => void;
  onSukses: () => void;
}) {
  const [courtId, setCourtId] = useState(lapangan[0]?.id ?? '');
  const [jamMulai, setJamMulai] = useState(jamBuka);
  const [jamSelesai, setJamSelesai] = useState(jamBuka + 1);
  const [alasan, setAlasan] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (jamSelesai <= jamMulai) {
      setError('Jam selesai harus setelah jam mulai.');
      return;
    }
    setMengirim(true);
    const hasil = await blokirSlotAction({ courtId, tanggal, jamMulai, jamSelesai, alasan });
    setMengirim(false);
    if (!hasil.ok) {
      setError(hasil.pesan);
      return;
    }
    showToast('Slot diblokir.', 'success');
    onSukses();
  }

  const pilihanJam = Array.from({ length: Math.max(jamTutup - jamBuka, 1) }, (_, i) => jamBuka + i);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-blokir"
        className="bg-surface rounded-t-card-lg sm:rounded-card-lg max-h-[92dvh] w-full max-w-lg overflow-y-auto p-5"
      >
        <h2 id="judul-blokir" className="font-display text-ink text-[20px] font-bold">
          Blokir slot · {formatWibDateLabel(tanggal).fullLabel}
        </h2>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Lapangan
            <select
              value={courtId}
              onChange={(e) => setCourtId(e.target.value)}
              className="rounded-control border-border-strong min-h-[44px] border px-3"
            >
              {lapangan.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nama}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Jam mulai
              <select
                value={jamMulai}
                onChange={(e) => setJamMulai(Number(e.target.value))}
                className="rounded-control border-border-strong min-h-[44px] border px-3"
              >
                {pilihanJam.map((h) => (
                  <option key={h} value={h}>
                    {labelJam(h)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
              Jam selesai
              <select
                value={jamSelesai}
                onChange={(e) => setJamSelesai(Number(e.target.value))}
                className="rounded-control border-border-strong min-h-[44px] border px-3"
              >
                {[...pilihanJam, jamTutup].map((h) => (
                  <option key={h} value={h}>
                    {h === 24 ? '24.00' : labelJam(h)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Input
            name="alasan-blokir"
            label="Alasan (opsional)"
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            placeholder="Perawatan, turnamen, acara internal..."
          />
          {error ? (
            <p role="alert" className="text-danger text-[13px] font-medium">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="submit" variant="primary" disabled={mengirim}>
              {mengirim ? 'Menyimpan...' : 'Blokir'}
            </Button>
            <Button type="button" variant="secondary" onClick={onTutup}>
              Batal
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
