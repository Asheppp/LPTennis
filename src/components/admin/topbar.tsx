'use client';

import { Suspense, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { CloseIcon } from '@/components/ui/icons';
import {
  FILTER_KOSONG,
  PRESET_RENTANG,
  bacaFilter,
  bacaRentang,
  labelRentang,
  paramRekap,
  rentangPreset,
  type FilterAdmin,
  type IdPreset,
} from '@/lib/admin/rentang';
import { getWibTodayString } from '@/lib/timezone';
import { cn } from '@/lib/format';

export interface OpsiFilter {
  venue: Array<{ id: string; nama: string }>;
  kecamatan: string[];
  sumber: string[];
  /** Tampilkan filter perangkat (hanya berlaku untuk angka kunjungan). Bawaan: ya. */
  perangkat?: boolean;
}

const PERANGKAT = [
  { id: 'hp', label: 'HP' },
  { id: 'tablet', label: 'Tablet' },
  { id: 'desktop', label: 'Desktop' },
];

function keParam(sp: URLSearchParams): Record<string, string> {
  return Object.fromEntries(sp.entries());
}

/**
 * Topbar halaman admin (DESIGN-ADMIN §2, §5.5, §5.6): judul, pemilih rentang (tersimpan di URL),
 * tombol filter, tombol ekspor, dan chip filter aktif.
 */
interface PropsTopbar {
  judul: string;
  keterangan?: string;
  rentang?: boolean;
  filter?: OpsiFilter;
  /** Jenis ekspor CSV (lihat /admin/ekspor). */
  ekspor?: string;
  aksi?: ReactNode;
}

export function Topbar(props: PropsTopbar) {
  return (
    <Suspense
      fallback={
        <div className="border-border sticky top-0 z-30 border-b bg-white print:hidden">
          <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6 lg:min-h-16">
            <h1 className="font-display text-ink text-[22px] font-extrabold sm:text-[24px]">
              {props.judul}
            </h1>
          </div>
        </div>
      }
    >
      <TopbarIsi {...props} />
    </Suspense>
  );
}

function TopbarIsi({
  judul,
  keterangan,
  rentang = false,
  filter,
  ekspor,
  aksi,
}: PropsTopbar) {
  const sp = useSearchParams();
  const pathname = usePathname() ?? '/admin';
  const router = useRouter();
  const param = useMemo(() => keParam(new URLSearchParams(sp?.toString() ?? '')), [sp]);
  const r = useMemo(() => bacaRentang(param, getWibTodayString()), [param]);
  const f = useMemo(() => bacaFilter(param), [param]);
  const [panel, setPanel] = useState<'rentang' | 'filter' | null>(null);

  function terapkan(rBaru: typeof r, fBaru: FilterAdmin) {
    // Parameter lain di halaman (mis. satuan grafik) dipertahankan.
    const lain: Record<string, string> = {};
    for (const [k, v] of Object.entries(param)) {
      if (!['rentang', 'dari', 'sampai', 'banding', 'venue', 'kecamatan', 'perangkat', 'sumber', 'hal'].includes(k)) {
        lain[k] = v;
      }
    }
    setPanel(null);
    router.push(`${pathname}?${paramRekap(rBaru, fBaru, lain).toString()}`);
  }

  const chip: Array<{ label: string; hapus: FilterAdmin }> = [];
  if (filter) {
    for (const id of f.venue) {
      chip.push({
        label: filter.venue.find((v) => v.id === id)?.nama ?? 'Venue',
        hapus: { ...f, venue: f.venue.filter((x) => x !== id) },
      });
    }
    for (const k of f.kecamatan) chip.push({ label: `Kec. ${k}`, hapus: { ...f, kecamatan: f.kecamatan.filter((x) => x !== k) } });
    for (const p of f.perangkat) chip.push({ label: PERANGKAT.find((x) => x.id === p)?.label ?? p, hapus: { ...f, perangkat: f.perangkat.filter((x) => x !== p) } });
    for (const s of f.sumber) chip.push({ label: `Sumber: ${s}`, hapus: { ...f, sumber: f.sumber.filter((x) => x !== s) } });
  }

  const hrefEkspor = ekspor
    ? `/admin/ekspor?${new URLSearchParams({ ...param, jenis: ekspor }).toString()}`
    : null;

  return (
    <div className="border-border sticky top-0 z-30 border-b bg-white">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:min-h-16">
        <div className="mr-auto min-w-0">
          <h1 className="font-display text-ink text-[22px] leading-tight font-extrabold sm:text-[24px]">
            {judul}
          </h1>
          {keterangan ? <p className="text-muted text-[13px]">{keterangan}</p> : null}
        </div>
        {aksi}
        {rentang ? (
          <Button
            variant="secondary"
            onClick={() => setPanel(panel === 'rentang' ? null : 'rentang')}
            aria-expanded={panel === 'rentang'}
            className="min-h-[40px] px-3 text-[14px]"
          >
            <span className="tabular-nums">{labelRentang(r.dari, r.sampai)}</span>
            <span aria-hidden>▾</span>
          </Button>
        ) : null}
        {filter ? (
          <Button
            variant="secondary"
            onClick={() => setPanel(panel === 'filter' ? null : 'filter')}
            aria-expanded={panel === 'filter'}
            className="min-h-[40px] px-3 text-[14px]"
          >
            Filter{chip.length ? ` (${chip.length})` : ''}
          </Button>
        ) : null}
        {hrefEkspor ? (
          <a
            href={hrefEkspor}
            className="rounded-control border-border-strong text-ink inline-flex min-h-[40px] items-center gap-1.5 border bg-white px-3 text-[14px] font-semibold hover:bg-bg"
            download
          >
            <span aria-hidden>⤓</span> Ekspor CSV
          </a>
        ) : null}
      </div>

      {chip.length ? (
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 pb-3 sm:px-6">
          {chip.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => terapkan(r, c.hapus)}
              className="rounded-pill bg-sky-100 text-navy-900 inline-flex min-h-[32px] items-center gap-1 px-3 text-[13px] font-medium"
              aria-label={`Hapus filter ${c.label}`}
            >
              {c.label}
              <CloseIcon className="h-3.5 w-3.5" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => terapkan(r, FILTER_KOSONG)}
            className="text-[13px] font-semibold text-blue-600 hover:underline"
          >
            Reset semua
          </button>
        </div>
      ) : null}

      {panel === 'rentang' ? (
        <PanelRentang
          awal={r}
          onBatal={() => setPanel(null)}
          onTerapkan={(rBaru) => terapkan(rBaru, f)}
        />
      ) : null}
      {panel === 'filter' && filter ? (
        <PanelFilter
          opsi={filter}
          awal={f}
          onBatal={() => setPanel(null)}
          onTerapkan={(fBaru) => terapkan(r, fBaru)}
        />
      ) : null}
    </div>
  );
}

function PanelRentang({
  awal,
  onBatal,
  onTerapkan,
}: {
  awal: ReturnType<typeof bacaRentang>;
  onBatal: () => void;
  onTerapkan: (r: ReturnType<typeof bacaRentang>) => void;
}) {
  const hariIni = getWibTodayString();
  const [dari, setDari] = useState(awal.dari);
  const [sampai, setSampai] = useState(awal.sampai);
  const [preset, setPreset] = useState<IdPreset | 'kustom'>(awal.preset);
  const [banding, setBanding] = useState(awal.banding);
  const valid = dari && sampai && dari <= sampai;

  return (
    <div className="border-border mx-auto max-w-[1440px] border-t px-4 py-4 sm:px-6">
      <div className="flex flex-col gap-4 md:flex-row">
        <ul className="flex flex-wrap gap-2 md:w-48 md:flex-col md:gap-1" aria-label="Rentang cepat">
          {PRESET_RENTANG.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  const x = rentangPreset(p.id, hariIni);
                  setDari(x.dari);
                  setSampai(x.sampai);
                  setPreset(p.id);
                }}
                aria-pressed={preset === p.id}
                className={cn(
                  'rounded-control min-h-[36px] w-full px-3 text-left text-[14px] font-medium',
                  preset === p.id ? 'bg-navy-900 text-white' : 'text-ink hover:bg-bg',
                )}
              >
                {p.label}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex flex-wrap gap-3">
            <label className="text-ink flex flex-col gap-1 text-[13px] font-semibold">
              Dari
              <input
                type="date"
                value={dari}
                max={hariIni}
                onChange={(e) => {
                  setDari(e.target.value);
                  setPreset('kustom');
                }}
                className="rounded-control border-border-strong min-h-[40px] border px-3 font-normal"
              />
            </label>
            <label className="text-ink flex flex-col gap-1 text-[13px] font-semibold">
              Sampai
              <input
                type="date"
                value={sampai}
                max={hariIni}
                onChange={(e) => {
                  setSampai(e.target.value);
                  setPreset('kustom');
                }}
                className="rounded-control border-border-strong min-h-[40px] border px-3 font-normal"
              />
            </label>
          </div>
          <label className="text-ink flex min-h-[36px] items-center gap-2 text-[14px]">
            <input
              type="checkbox"
              checked={banding}
              onChange={(e) => setBanding(e.target.checked)}
              className="accent-navy-900 h-4 w-4"
            />
            Bandingkan dengan periode sebelumnya
          </label>
          {!valid ? (
            <p role="alert" className="text-danger text-[13px]">
              Tanggal awal harus sebelum tanggal akhir.
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button
              disabled={!valid}
              onClick={() =>
                onTerapkan({
                  dari,
                  sampai,
                  preset: preset === 'kustom' ? 'kustom' : preset,
                  banding,
                })
              }
            >
              Terapkan
            </Button>
            <Button variant="secondary" onClick={onBatal}>
              Batal
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Centang({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="text-ink flex min-h-[36px] items-center gap-2 text-[14px]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-navy-900 h-4 w-4"
      />
      {label}
    </label>
  );
}

function PanelFilter({
  opsi,
  awal,
  onBatal,
  onTerapkan,
}: {
  opsi: OpsiFilter;
  awal: FilterAdmin;
  onBatal: () => void;
  onTerapkan: (f: FilterAdmin) => void;
}) {
  const [f, setF] = useState<FilterAdmin>(awal);
  function ubah(k: keyof FilterAdmin, nilai: string, pilih: boolean) {
    setF((x) => ({
      ...x,
      [k]: pilih ? [...new Set([...x[k], nilai])] : x[k].filter((v) => v !== nilai),
    }));
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="judul-filter">
      <button type="button" aria-label="Tutup filter" className="absolute inset-0 bg-black/30" onClick={onBatal} />
      <div className="absolute inset-y-0 right-0 flex w-[360px] max-w-full flex-col bg-white shadow-xl">
        <div className="border-border flex items-center justify-between border-b px-5 py-4">
          <h2 id="judul-filter" className="font-display text-ink text-[18px] font-bold">
            Filter
          </h2>
          <button
            type="button"
            onClick={onBatal}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full"
            aria-label="Tutup filter"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {opsi.perangkat !== false ? (
            <fieldset>
              <legend className="text-ink text-[14px] font-bold">Perangkat</legend>
              {PERANGKAT.map((p) => (
                <Centang
                  key={p.id}
                  label={p.label}
                  checked={f.perangkat.includes(p.id)}
                  onChange={(v) => ubah('perangkat', p.id, v)}
                />
              ))}
            </fieldset>
          ) : null}
          {opsi.sumber.length ? (
            <fieldset>
              <legend className="text-ink text-[14px] font-bold">Sumber kunjungan</legend>
              {opsi.sumber.map((s) => (
                <Centang key={s} label={s} checked={f.sumber.includes(s)} onChange={(v) => ubah('sumber', s, v)} />
              ))}
            </fieldset>
          ) : null}
          {opsi.kecamatan.length ? (
            <fieldset>
              <legend className="text-ink text-[14px] font-bold">Kecamatan</legend>
              <div className="grid grid-cols-2 gap-x-2">
                {opsi.kecamatan.map((k) => (
                  <Centang key={k} label={k} checked={f.kecamatan.includes(k)} onChange={(v) => ubah('kecamatan', k, v)} />
                ))}
              </div>
            </fieldset>
          ) : null}
          <fieldset>
            <legend className="text-ink text-[14px] font-bold">Venue</legend>
            {opsi.venue.map((v) => (
              <Centang key={v.id} label={v.nama} checked={f.venue.includes(v.id)} onChange={(x) => ubah('venue', v.id, x)} />
            ))}
          </fieldset>
        </div>
        <div className="border-border flex gap-2 border-t px-5 py-4">
          <Button onClick={() => onTerapkan(f)}>Terapkan</Button>
          <Button variant="secondary" onClick={() => setF(FILTER_KOSONG)}>
            Reset
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Tautan antarhalaman admin yang membawa rentang + filter aktif. */
export function TautanRekap(props: { href: string; className?: string; children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <Link href={props.href} className={props.className}>
          {props.children}
        </Link>
      }
    >
      <TautanRekapIsi {...props} />
    </Suspense>
  );
}

function TautanRekapIsi({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const sp = useSearchParams();
  const param = keParam(new URLSearchParams(sp?.toString() ?? ''));
  const r = bacaRentang(param, getWibTodayString());
  const q = paramRekap(r, bacaFilter(param)).toString();
  return (
    <Link href={q ? `${href}?${q}` : href} className={className}>
      {children}
    </Link>
  );
}
