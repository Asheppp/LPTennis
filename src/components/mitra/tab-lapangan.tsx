'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { showToast } from '@/components/ui/toast';
import { formatRupiah } from '@/lib/format';
import type { HargaItem, LapanganItem } from '@/lib/mitra/data';
import { simpanHargaAction, simpanLapanganAction } from '@/app/mitra/actions';
import { labelJam } from './bersama';

const PERMUKAAN = [
  { id: 'hard_court', label: 'Hard court' },
  { id: 'clay', label: 'Clay' },
  { id: 'rumput_sintetis', label: 'Rumput sintetis' },
];

export interface PropsTabLapangan {
  venueId: string;
  lapangan: LapanganItem[];
}

export function TabLapangan({ venueId, lapangan }: PropsTabLapangan) {
  const router = useRouter();
  const [menambah, setMenambah] = useState(false);

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-ink text-[20px] font-bold">Lapangan & harga</h2>
            <p className="text-muted text-[13px]">
              Atur lapangan dan tarif per jam. Harga dibedakan hari kerja dan akhir pekan.
            </p>
          </div>
          <Button type="button" variant="primary" onClick={() => setMenambah((v) => !v)}>
            {menambah ? 'Tutup form' : 'Tambah lapangan'}
          </Button>
        </div>

        {menambah ? (
          <FormLapangan
            venueId={venueId}
            onSukses={() => {
              setMenambah(false);
              router.refresh();
            }}
          />
        ) : null}
      </Card>

      {lapangan.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-muted text-[14px]">Belum ada lapangan. Tambahkan lapangan pertama.</p>
        </Card>
      ) : null}

      {lapangan.map((l) => (
        <KartuLapangan key={l.id} venueId={venueId} lapangan={l} />
      ))}
    </div>
  );
}

function FormLapangan({
  venueId,
  lapangan,
  onSukses,
  onBatal,
}: {
  venueId: string;
  lapangan?: LapanganItem;
  onSukses: () => void;
  onBatal?: () => void;
}) {
  const [nama, setNama] = useState(lapangan?.nama ?? '');
  const [permukaan, setPermukaan] = useState(lapangan?.permukaan ?? 'hard_court');
  const [indoor, setIndoor] = useState(lapangan?.indoor ?? false);
  const [lampu, setLampu] = useState(lapangan?.lampu ?? true);
  const [aktif, setAktif] = useState(lapangan?.aktif ?? true);
  const [mengirim, setMengirim] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMengirim(true);
    const hasil = await simpanLapanganAction({
      id: lapangan?.id,
      venueId,
      nama,
      permukaan,
      indoor,
      lampu,
      aktif,
    });
    setMengirim(false);
    if (!hasil.ok) {
      setError(hasil.pesan);
      return;
    }
    showToast(lapangan ? 'Lapangan diperbarui.' : 'Lapangan ditambahkan.', 'success');
    onSukses();
  }

  return (
    <form onSubmit={handleSubmit} className="border-border mt-4 space-y-3 border-t pt-4">
      <Input
        name="nama-lapangan"
        label="Nama lapangan"
        required
        value={nama}
        onChange={(e) => setNama(e.target.value)}
        placeholder="Contoh: Lapangan 1"
      />
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
        Permukaan
        <select
          value={permukaan}
          onChange={(e) => setPermukaan(e.target.value)}
          className="rounded-control border-border-strong min-h-[44px] border px-3"
        >
          {PERMUKAAN.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap gap-4 text-[13px] font-semibold">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={indoor} onChange={(e) => setIndoor(e.target.checked)} />
          Indoor
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={lampu} onChange={(e) => setLampu(e.target.checked)} />
          Lampu malam
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} />
          Aktif (bisa dipesan)
        </label>
      </div>
      {error ? (
        <p role="alert" className="text-danger text-[13px] font-medium">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={mengirim}>
          {mengirim ? 'Menyimpan...' : 'Simpan lapangan'}
        </Button>
        {onBatal ? (
          <Button type="button" variant="secondary" onClick={onBatal}>
            Batal
          </Button>
        ) : null}
      </div>
    </form>
  );
}

type BarisEdit = HargaItem & { kunci: string };

function barisDariHarga(h: HargaItem[]): BarisEdit[] {
  return h.map((r) => ({ ...r, kunci: r.id }));
}

function KartuLapangan({ venueId, lapangan }: { venueId: string; lapangan: LapanganItem }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [baris, setBaris] = useState<BarisEdit[]>(() => barisDariHarga(lapangan.harga));
  const [mengirim, setMengirim] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function ubah(kunci: string, patch: Partial<BarisEdit>) {
    setBaris((prev) => prev.map((b) => (b.kunci === kunci ? { ...b, ...patch } : b)));
  }

  function tambahBaris() {
    setBaris((prev) => [
      ...prev,
      {
        kunci: `baru-${Date.now()}`,
        id: '',
        hari: 'weekday',
        jamMulai: 6,
        jamSelesai: 12,
        hargaPerJam: 100000,
        primeTime: false,
      },
    ]);
  }

  async function handleSimpan(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMengirim(true);
    const hasil = await simpanHargaAction(
      lapangan.id,
      baris.map((b) => ({
        hari: b.hari,
        jamMulai: b.jamMulai,
        jamSelesai: b.jamSelesai,
        hargaPerJam: b.hargaPerJam,
        primeTime: b.primeTime,
      })),
    );
    setMengirim(false);
    if (!hasil.ok) {
      setError(hasil.pesan);
      return;
    }
    showToast('Harga lapangan disimpan.', 'success');
    setEdit(false);
    router.refresh();
  }

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-ink text-[18px] font-bold">{lapangan.nama}</h3>
          <p className="text-muted text-[13px]">
            {PERMUKAAN.find((p) => p.id === lapangan.permukaan)?.label ?? 'Permukaan belum diisi'}
            {lapangan.indoor ? ' · Indoor' : ' · Outdoor'}
            {lapangan.lampu ? ' · Lampu' : ''}
            {lapangan.aktif ? '' : ' · Nonaktif'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => setEdit((v) => !v)}>
            {edit ? 'Tutup' : 'Ubah lapangan'}
          </Button>
        </div>
      </div>

      {edit ? (
        <div className="border-border mt-4 border-t pt-4">
          <FormLapangan
            venueId={venueId}
            lapangan={lapangan}
            onSukses={() => {
              setEdit(false);
              router.refresh();
            }}
            onBatal={() => setEdit(false)}
          />
        </div>
      ) : null}

      <div className="border-border mt-4 border-t pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-ink text-[15px] font-bold">Tarif per jam</h4>
          <Button type="button" variant="secondary" onClick={tambahBaris}>
            Tambah baris
          </Button>
        </div>

        <form onSubmit={handleSimpan} className="mt-3 space-y-2">
          {baris.length === 0 ? (
            <p className="text-muted text-[13px]">
              Belum ada tarif. Tambahkan baris harga agar lapangan bisa dipesan.
            </p>
          ) : null}
          {baris.map((b) => (
            <div
              key={b.kunci}
              className="border-border rounded-card-sm grid gap-2 border p-3 sm:grid-cols-[1fr_1fr_1fr_1.2fr_auto_auto] sm:items-end"
            >
              <label className="flex flex-col gap-1 text-[12px] font-semibold">
                Hari
                <select
                  value={b.hari}
                  onChange={(e) =>
                    ubah(b.kunci, { hari: e.target.value === 'weekend' ? 'weekend' : 'weekday' })
                  }
                  className="rounded-control border-border-strong min-h-[44px] border px-2"
                >
                  <option value="weekday">Hari kerja</option>
                  <option value="weekend">Akhir pekan</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold">
                Mulai
                <select
                  value={b.jamMulai}
                  onChange={(e) => ubah(b.kunci, { jamMulai: Number(e.target.value) })}
                  className="rounded-control border-border-strong min-h-[44px] border px-2"
                >
                  {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                    <option key={h} value={h}>
                      {labelJam(h)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold">
                Selesai
                <select
                  value={b.jamSelesai}
                  onChange={(e) => ubah(b.kunci, { jamSelesai: Number(e.target.value) })}
                  className="rounded-control border-border-strong min-h-[44px] border px-2"
                >
                  {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => (
                    <option key={h} value={h}>
                      {h === 24 ? '24.00' : labelJam(h)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold">
                Harga / jam
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={b.hargaPerJam}
                  onChange={(e) => ubah(b.kunci, { hargaPerJam: Number(e.target.value) })}
                  className="rounded-control border-border-strong min-h-[44px] border px-2 text-right"
                  aria-label={`Harga ${b.hari} ${labelJam(b.jamMulai)}`}
                />
              </label>
              <label className="text-ink inline-flex min-h-[44px] items-center gap-2 text-[12px] font-semibold">
                <input
                  type="checkbox"
                  checked={b.primeTime}
                  onChange={(e) => ubah(b.kunci, { primeTime: e.target.checked })}
                />
                Prime
              </label>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setBaris((prev) => prev.filter((x) => x.kunci !== b.kunci))}
              >
                Hapus
              </Button>
            </div>
          ))}

          {error ? (
            <p role="alert" className="text-danger text-[13px] font-medium">
              {error}
            </p>
          ) : null}
          <Button type="submit" variant="primary" disabled={mengirim}>
            {mengirim ? 'Menyimpan...' : 'Simpan tarif'}
          </Button>
        </form>

        <p className="text-muted mt-2 text-[12px]">
          Contoh tampilan harga:{' '}
          {lapangan.harga.length > 0
            ? lapangan.harga
                .slice(0, 2)
                .map((h) => `${labelJam(h.jamMulai)} ${formatRupiah(h.hargaPerJam)}`)
                .join(' · ')
            : '—'}
        </p>
      </div>
    </Card>
  );
}
