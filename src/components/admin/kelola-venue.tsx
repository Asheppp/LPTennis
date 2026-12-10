'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { simpanUnggulanAction, ubahVenueAction } from '@/app/admin/actions';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import type { VenueAdmin } from '@/lib/admin/data';
import { cn } from '@/lib/format';

const LABEL_STATUS: Record<string, string> = {
  mitra: 'Mitra',
  info_saja: 'Info saja',
  instansi: 'Instansi',
  draf: 'Draf',
};

function Saklar({
  aktif,
  label,
  disabled,
  onUbah,
}: {
  aktif: boolean;
  label: string;
  disabled?: boolean;
  onUbah: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={aktif}
      aria-label={label}
      disabled={disabled}
      onClick={() => onUbah(!aktif)}
      className="inline-flex min-h-[36px] items-center disabled:opacity-50 pointer-coarse:min-h-[44px]"
    >
      <span
        className={cn(
          'relative inline-block h-5 w-9 rounded-full transition-colors',
          aktif ? 'bg-[#15803D]' : 'bg-[#C5CFDB]',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none',
            aktif ? 'left-[18px]' : 'left-0.5',
          )}
        />
      </span>
    </button>
  );
}

/** Daftar venue + pengaturan venue unggulan (AD-12): seret-lepas atau tombol naik/turun. */
export function KelolaVenue({ venues }: { venues: VenueAdmin[] }) {
  const router = useRouter();
  const [sibuk, mulai] = useTransition();
  const [cari, setCari] = useState('');
  const awalUnggulan = useMemo(
    () =>
      venues
        .filter((v) => v.unggulan)
        .sort((a, b) => (a.urutan_unggulan ?? 9) - (b.urutan_unggulan ?? 9))
        .map((v) => v.id),
    [venues],
  );
  const [unggulan, setUnggulan] = useState<string[]>(awalUnggulan);
  const [seret, setSeret] = useState<number | null>(null);
  const berubah = unggulan.join() !== awalUnggulan.join();
  const peta = useMemo(() => new Map(venues.map((v) => [v.id, v])), [venues]);

  function ubah(v: VenueAdmin, data: Parameters<typeof ubahVenueAction>[1], pesan: string) {
    mulai(async () => {
      const hasil = await ubahVenueAction(v.id, data);
      if (!hasil.ok) showToast(hasil.pesan, 'danger');
      else {
        showToast(pesan, 'success');
        router.refresh();
      }
    });
  }

  function pindah(dari: number, ke: number) {
    if (ke < 0 || ke >= unggulan.length || dari === ke) return;
    const baru = [...unggulan];
    const [item] = baru.splice(dari, 1);
    baru.splice(ke, 0, item!);
    setUnggulan(baru);
  }

  function simpanUnggulan() {
    mulai(async () => {
      const hasil = await simpanUnggulanAction(unggulan);
      if (!hasil.ok) showToast(hasil.pesan, 'danger');
      else {
        showToast('Venue unggulan disimpan. Beranda memakai urutan baru.', 'success');
        router.refresh();
      }
    });
  }

  const layakUnggulan = (v: VenueAdmin) => v.terverifikasi && v.status !== 'draf' && v.jumlah_foto > 0;
  const tampil = venues.filter((v) => {
    const q = cari.trim().toLowerCase();
    return !q || v.nama.toLowerCase().includes(q) || v.kecamatan.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <section className="border-border rounded-[14px] border bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-ink text-[15px] font-bold">Venue unggulan di beranda</h2>
            <p className="text-muted text-[12px]">
              4–6 venue terverifikasi yang punya foto. Seret untuk mengubah urutan, atau pakai tombol ↑ ↓.
            </p>
          </div>
          <div className="flex gap-2">
            {berubah ? (
              <Button variant="ghost" onClick={() => setUnggulan(awalUnggulan)} disabled={sibuk}>
                Urungkan
              </Button>
            ) : null}
            <Button onClick={simpanUnggulan} disabled={!berubah || sibuk} data-testid="simpan-unggulan">
              Simpan urutan
            </Button>
          </div>
        </div>
        <ol className="mt-3 space-y-2" aria-label="Urutan venue unggulan">
          {unggulan.map((id, i) => {
            const v = peta.get(id);
            if (!v) return null;
            return (
              <li
                key={id}
                draggable
                onDragStart={(e) => {
                  setSeret(i);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (seret !== null) pindah(seret, i);
                  setSeret(null);
                }}
                onDragEnd={() => setSeret(null)}
                className={cn(
                  'border-border flex cursor-grab items-center gap-3 rounded-[10px] border bg-white px-3 py-2',
                  seret === i && 'opacity-50',
                )}
              >
                <span aria-hidden className="text-muted select-none">⋮⋮</span>
                <span className="font-display text-navy-700 w-5 text-[15px] font-bold tabular-nums">{i + 1}</span>
                <span className="text-ink min-w-0 flex-1 truncate text-[14px] font-semibold">
                  {v.nama}
                  <span className="text-muted font-normal"> · {v.kecamatan}</span>
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    aria-label={`Naikkan ${v.nama}`}
                    disabled={i === 0}
                    onClick={() => pindah(i, i - 1)}
                    className="hover:bg-bg h-9 w-9 rounded-full disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Turunkan ${v.nama}`}
                    disabled={i === unggulan.length - 1}
                    onClick={() => pindah(i, i + 1)}
                    className="hover:bg-bg h-9 w-9 rounded-full disabled:opacity-30"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={`Keluarkan ${v.nama} dari unggulan`}
                    onClick={() => setUnggulan(unggulan.filter((x) => x !== id))}
                    className="text-danger hover:bg-danger-bg h-9 w-9 rounded-full"
                  >
                    ✕
                  </button>
                </span>
              </li>
            );
          })}
        </ol>
        <p
          className={cn(
            'mt-2 text-[12px]',
            unggulan.length < 4 || unggulan.length > 6 ? 'text-danger font-semibold' : 'text-muted',
          )}
          aria-live="polite"
        >
          {unggulan.length} dipilih (harus 4–6).
        </p>
      </section>

      <section className="border-border rounded-[14px] border bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-display text-ink text-[15px] font-bold">{venues.length} venue</h2>
          <label className="flex flex-col gap-1">
            <span className="sr-only">Cari venue</span>
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari nama atau kecamatan"
              className="rounded-control border-border-strong min-h-[40px] w-64 border px-3 text-[14px] pointer-coarse:min-h-[44px]"
            />
          </label>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-[14px]">
            <thead>
              <tr className="text-muted bg-[#F7F9FC] text-left text-[12px] font-semibold uppercase">
                <th scope="col" className="px-3 py-2">Venue</th>
                <th scope="col" className="px-3 py-2">Status</th>
                <th scope="col" className="px-3 py-2">Terverifikasi</th>
                <th scope="col" className="px-3 py-2">Bisa booking</th>
                <th scope="col" className="px-3 py-2 text-right">Lapangan</th>
                <th scope="col" className="px-3 py-2 text-right">Foto</th>
                <th scope="col" className="px-3 py-2">Mitra</th>
                <th scope="col" className="px-3 py-2">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((v) => {
                const diUnggulan = unggulan.includes(v.id);
                return (
                  <tr key={v.id} className="border-border border-t align-middle">
                    <td className="px-3 py-2">
                      <Link href={`/venue/${v.slug}`} target="_blank" className="text-ink font-semibold hover:underline">
                        {v.nama}
                      </Link>
                      <span className="text-muted block text-[12px]">
                        {v.kecamatan}
                        {v.data_contoh ? ' · data contoh' : ''}
                        {!v.kontak_terverifikasi ? ' · kontak belum diverifikasi' : ''}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <select
                        aria-label={`Status ${v.nama}`}
                        value={v.status}
                        disabled={sibuk}
                        onChange={(e) =>
                          ubah(v, { status: e.target.value }, `Status ${v.nama} menjadi ${LABEL_STATUS[e.target.value]}.`)
                        }
                        className="rounded-control border-border-strong min-h-[36px] border bg-white px-2 text-[13px] pointer-coarse:min-h-[44px]"
                      >
                        {Object.entries(LABEL_STATUS).map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <Saklar
                        aktif={v.terverifikasi}
                        label={`${v.nama} terverifikasi`}
                        disabled={sibuk}
                        onUbah={(x) =>
                          ubah(v, { terverifikasi: x }, x ? `${v.nama} ditandai terverifikasi.` : `Tanda terverifikasi ${v.nama} dicabut.`)
                        }
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Saklar
                        aktif={v.bisa_booking}
                        label={`${v.nama} bisa dibooking online`}
                        disabled={sibuk}
                        onUbah={(x) =>
                          ubah(v, { bisa_booking: x }, x ? `${v.nama} kini bisa dibooking.` : `Booking online ${v.nama} dimatikan.`)
                        }
                      />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{v.jumlah_lapangan}</td>
                    <td className={cn('px-3 py-2 text-right tabular-nums', v.jumlah_foto === 0 && 'text-danger font-semibold')}>
                      {v.jumlah_foto}
                    </td>
                    <td className="text-muted px-3 py-2 text-[13px]">{v.mitra.length ? v.mitra.join(', ') : '–'}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        <Link
                          href={`/mitra?venue=${v.id}&tab=profil`}
                          className="text-[13px] font-semibold text-blue-600 hover:underline"
                        >
                          Ubah
                        </Link>
                        {diUnggulan ? (
                          <span className="text-muted text-[13px]">Unggulan #{unggulan.indexOf(v.id) + 1}</span>
                        ) : layakUnggulan(v) ? (
                          <button
                            type="button"
                            disabled={unggulan.length >= 6}
                            onClick={() => setUnggulan([...unggulan, v.id])}
                            className="text-[13px] font-semibold text-blue-600 hover:underline disabled:text-muted disabled:no-underline"
                          >
                            + Unggulan
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
