'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition, type FormEvent } from 'react';
import { aturVenueAkunAction, ubahAkunAction, undangMitraAction } from '@/app/admin/actions';
import { Button } from '@/components/ui/button';
import { showToast } from '@/components/ui/toast';
import type { AkunAdmin } from '@/lib/admin/data';
import { formatWaktu } from '@/lib/admin/rentang';
import { cn } from '@/lib/format';

const PERAN: Array<{ nilai: AkunAdmin['peran']; label: string }> = [
  { nilai: 'pemain', label: 'Pemain' },
  { nilai: 'mitra', label: 'Mitra' },
  { nilai: 'pemantau', label: 'Pemantau' },
  { nilai: 'admin', label: 'Admin' },
];

const kontrol =
  'rounded-control border-border-strong text-ink min-h-[36px] border bg-white px-2 text-[13px] pointer-coarse:min-h-[44px]';

/** Akun & mitra (AD-34): ubah peran/aktif, tautkan venue, undang mitra baru. */
export function KelolaAkun({
  akun,
  venues,
  idSaya,
}: {
  akun: AkunAdmin[];
  venues: Array<{ id: string; nama: string }>;
  idSaya: string;
}) {
  const router = useRouter();
  const [sibuk, mulai] = useTransition();
  const [saring, setSaring] = useState<'semua' | AkunAdmin['peran']>('semua');
  const [cari, setCari] = useState('');

  function jalankan(janji: () => Promise<{ ok: boolean; pesan?: string; keterangan?: string }>, sukses: string) {
    mulai(async () => {
      const hasil = await janji();
      if (!hasil.ok) showToast(hasil.pesan ?? 'Gagal menyimpan.', 'danger');
      else {
        showToast(hasil.keterangan ?? sukses, 'success');
        router.refresh();
      }
    });
  }

  function undang(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    jalankan(async () => {
      const hasil = await undangMitraAction(
        String(data.get('email') ?? ''),
        String(data.get('nama') ?? ''),
        String(data.get('venue') ?? ''),
      );
      if (hasil.ok) form.reset();
      return hasil;
    }, 'Undangan dikirim.');
  }

  const q = cari.trim().toLowerCase();
  const tampil = akun.filter(
    (a) =>
      (saring === 'semua' || a.peran === saring) &&
      (!q || a.nama.toLowerCase().includes(q) || a.email.toLowerCase().includes(q)),
  );

  return (
    <div className="space-y-5">
      <section className="border-border rounded-[14px] border bg-white p-4 sm:p-5">
        <h2 className="font-display text-ink text-[15px] font-bold">Undang mitra</h2>
        <p className="text-muted text-[12px]">
          Email baru menerima undangan untuk membuat kata sandi. Email yang sudah terdaftar langsung ditautkan ke venue.
        </p>
        <form onSubmit={undang} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex min-w-[200px] flex-1 flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Email</span>
            <input name="email" type="email" required className={cn(kontrol, 'min-h-[40px] px-3 text-[14px]')} />
          </label>
          <label className="flex min-w-[160px] flex-1 flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Nama</span>
            <input name="nama" className={cn(kontrol, 'min-h-[40px] px-3 text-[14px]')} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-muted text-[12px] font-semibold">Venue</span>
            <select name="venue" required className={cn(kontrol, 'min-h-[40px] text-[14px]')} defaultValue="">
              <option value="" disabled>
                Pilih venue
              </option>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nama}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={sibuk} className="min-h-[40px] pointer-coarse:min-h-[44px]">
            Kirim undangan
          </Button>
        </form>
      </section>

      <section className="border-border rounded-[14px] border bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <nav aria-label="Saring peran" className="flex flex-wrap gap-1">
            {(['semua', 'admin', 'mitra', 'pemantau', 'pemain'] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={saring === p}
                onClick={() => setSaring(p)}
                className={cn(
                  'rounded-pill inline-flex min-h-[36px] items-center px-3 text-[13px] font-semibold capitalize pointer-coarse:min-h-[44px]',
                  saring === p ? 'bg-navy-900 text-white' : 'text-ink hover:bg-bg',
                )}
              >
                {p} ({p === 'semua' ? akun.length : akun.filter((a) => a.peran === p).length})
              </button>
            ))}
          </nav>
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            aria-label="Cari nama atau email"
            placeholder="Cari nama atau email"
            className={cn(kontrol, 'min-h-[40px] w-64 px-3 text-[14px]')}
          />
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-[14px]">
            <thead>
              <tr className="text-muted bg-[#F7F9FC] text-left text-[12px] font-semibold uppercase">
                <th scope="col" className="px-3 py-2">Akun</th>
                <th scope="col" className="px-3 py-2">Peran</th>
                <th scope="col" className="px-3 py-2">Aktif</th>
                <th scope="col" className="px-3 py-2">Venue dikelola</th>
                <th scope="col" className="px-3 py-2">Terakhir masuk</th>
              </tr>
            </thead>
            <tbody>
              {tampil.map((a) => {
                const saya = a.id === idSaya;
                const sisaVenue = venues.filter((v) => !a.venue.some((x) => x.id === v.id));
                return (
                  <tr key={a.id} className="border-border border-t align-top">
                    <td className="px-3 py-2">
                      <span className="text-ink font-semibold">
                        {a.nama}
                        {saya ? <span className="text-muted font-normal"> (Anda)</span> : null}
                      </span>
                      <span className="text-muted block text-[12px] break-all">{a.email}</span>
                    </td>
                    <td className="px-3 py-2">
                      <select
                        aria-label={`Peran ${a.nama}`}
                        value={a.peran}
                        disabled={sibuk || saya}
                        onChange={(e) =>
                          jalankan(
                            () => ubahAkunAction(a.id, e.target.value as AkunAdmin['peran'], a.aktif),
                            `Peran ${a.nama} diubah.`,
                          )
                        }
                        className={kontrol}
                      >
                        {PERAN.map((p) => (
                          <option key={p.nilai} value={p.nilai}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <label className="inline-flex min-h-[36px] items-center gap-2 pointer-coarse:min-h-[44px]">
                        <input
                          type="checkbox"
                          checked={a.aktif}
                          disabled={sibuk || saya}
                          onChange={(e) =>
                            jalankan(
                              () => ubahAkunAction(a.id, a.peran, e.target.checked),
                              e.target.checked ? `${a.nama} diaktifkan.` : `${a.nama} dinonaktifkan.`,
                            )
                          }
                          className="h-4 w-4"
                        />
                        <span className={a.aktif ? 'text-ink' : 'text-danger font-semibold'}>
                          {a.aktif ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </label>
                    </td>
                    <td className="px-3 py-2">
                      <ul className="flex flex-wrap gap-1.5">
                        {a.venue.map((v) => (
                          <li
                            key={v.id}
                            className="rounded-pill bg-bg inline-flex items-center gap-1 py-0.5 pr-1 pl-2.5 text-[12px] font-semibold"
                          >
                            {v.nama}
                            <button
                              type="button"
                              disabled={sibuk}
                              aria-label={`Lepas ${v.nama} dari ${a.nama}`}
                              onClick={() =>
                                jalankan(() => aturVenueAkunAction(a.id, v.id, false), `${v.nama} dilepas dari ${a.nama}.`)
                              }
                              className="text-muted hover:text-danger inline-flex h-7 w-7 items-center justify-center rounded-full"
                            >
                              ✕
                            </button>
                          </li>
                        ))}
                      </ul>
                      {a.peran === 'mitra' || a.venue.length ? (
                        <select
                          aria-label={`Tambah venue untuk ${a.nama}`}
                          value=""
                          disabled={sibuk}
                          onChange={(e) => {
                            const v = venues.find((x) => x.id === e.target.value);
                            if (v) jalankan(() => aturVenueAkunAction(a.id, v.id, true), `${v.nama} ditautkan ke ${a.nama}.`);
                          }}
                          className={cn(kontrol, 'mt-1.5')}
                        >
                          <option value="">+ Tambah venue</option>
                          {sisaVenue.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.nama}
                            </option>
                          ))}
                        </select>
                      ) : null}
                    </td>
                    <td className="text-muted px-3 py-2 text-[13px]">
                      {a.terakhir_masuk ? formatWaktu(a.terakhir_masuk) : a.diundang ? 'Diundang, belum masuk' : 'Belum pernah'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {tampil.length === 0 ? <p className="text-muted py-6 text-center text-[14px]">Tidak ada akun yang cocok.</p> : null}
        </div>
      </section>
    </div>
  );
}
