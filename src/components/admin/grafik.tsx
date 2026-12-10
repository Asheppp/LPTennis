'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatAngka } from '@/lib/admin/rentang';

/** Palet kategori DESIGN-ADMIN §4 (urutan tetap, "Lainnya" selalu abu-biru). */
export const WARNA_KATEGORI = ['#1D4E89', '#D0692B', '#2A8C80', '#7F6BB8', '#A8841A', '#7A8CA3'];

function langgananGerak(cb: () => void) {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

/** Animasi grafik 300 ms, mati saat prefers-reduced-motion (DESIGN-ADMIN §9). */
function useAnimasi(): boolean {
  return useSyncExternalStore(
    langgananGerak,
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  );
}

export interface KolomTabel<T> {
  label: string;
  nilai: (baris: T) => ReactNode;
  angka?: boolean;
}

/** Kartu grafik dengan tombol "Lihat tabel" (DESIGN-ADMIN §5.2, §10). */
export function KartuGrafik<T>({
  judul,
  keterangan,
  ringkasanAria,
  aksi,
  data,
  kolom,
  kosong,
  children,
}: {
  judul: string;
  keterangan?: string;
  ringkasanAria: string;
  aksi?: ReactNode;
  data: T[];
  kolom: KolomTabel<T>[];
  kosong?: string;
  children: ReactNode;
}) {
  const [tabel, setTabel] = useState(false);
  const adaData = data.length > 0;
  return (
    <section className="border-border min-w-0 rounded-[14px] border bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-ink text-[15px] font-bold">{judul}</h2>
          {keterangan ? <p className="text-muted text-[12px]">{keterangan}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {aksi}
          {adaData ? (
            <button
              type="button"
              onClick={() => setTabel((x) => !x)}
              className="rounded-control border-border-strong text-ink min-h-[36px] border px-3 text-[13px] font-semibold hover:bg-bg"
              aria-pressed={tabel}
            >
              {tabel ? 'Lihat grafik' : 'Lihat tabel'}
            </button>
          ) : null}
        </div>
      </div>
      <div className="mt-3">
        {!adaData ? (
          <StatusKosong teks={kosong ?? 'Belum ada data di rentang ini. Coba pilih 30 hari.'} />
        ) : tabel ? (
          <TabelSederhana data={data} kolom={kolom} />
        ) : (
          <figure role="img" aria-label={ringkasanAria} className="m-0">
            {children}
          </figure>
        )}
      </div>
    </section>
  );
}

export function StatusKosong({ teks }: { teks: string }) {
  return (
    <div className="text-muted flex min-h-[120px] flex-col items-center justify-center gap-2 text-center text-[14px]">
      <svg aria-hidden width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M4 19V5m0 14h16M8 15v-3m4 3V9m4 6v-5" strokeLinecap="round" />
      </svg>
      <p>{teks}</p>
    </div>
  );
}

export function TabelSederhana<T>({ data, kolom }: { data: T[]; kolom: KolomTabel<T>[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] border-collapse text-[14px]">
        <thead>
          <tr className="bg-[#F7F9FC]">
            {kolom.map((k) => (
              <th
                key={k.label}
                scope="col"
                className={`text-muted px-3 py-2 text-[12px] font-semibold uppercase ${k.angka ? 'text-right' : 'text-left'}`}
              >
                {k.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((baris, i) => (
            <tr key={i} className="border-border border-t hover:bg-[#F4F7FB]">
              {kolom.map((k, j) =>
                j === 0 ? (
                  <th key={k.label} scope="row" className="text-ink px-3 py-2 text-left font-medium">
                    {k.nilai(baris)}
                  </th>
                ) : (
                  <td
                    key={k.label}
                    className={`text-ink px-3 py-2 ${k.angka ? 'text-right tabular-nums' : ''}`}
                  >
                    {k.nilai(baris)}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const SUMBU = { fontSize: 12, fill: '#4A5A70' };

function TooltipIsi({
  active,
  payload,
  label,
  labelX,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string | number;
  labelX: (x: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="border-border rounded-[10px] border bg-white px-3 py-2 text-[12px] shadow-md">
      <p className="text-ink font-semibold">{labelX(String(label))}</p>
      {payload.map((p) => (
        <p key={p.name} className="tabular-nums" style={{ color: p.color }}>
          {p.name}: {formatAngka(p.value ?? 0)}
        </p>
      ))}
    </div>
  );
}

export interface SeriGaris {
  kunci: string;
  label: string;
  warna: string;
  /** Sumbu kanan dengan garis putus-putus (mis. booking). */
  kanan?: boolean;
}

/** Garis per periode, maksimal 3 seri; seri sumbu kanan putus-putus (DESIGN-ADMIN §5.3). */
export function GrafikGaris({
  data,
  sumbuX,
  labelX,
  seri,
}: {
  data: object[];
  sumbuX: string;
  labelX: (x: string) => string;
  seri: SeriGaris[];
}) {
  const animasi = useAnimasi();
  const [sembunyi, setSembunyi] = useState<string[]>([]);
  const adaKanan = seri.some((s) => s.kanan);
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data as Array<Record<string, unknown>>} margin={{ top: 8, right: adaKanan ? 4 : 12, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="#DFE6EF" vertical={false} />
          <XAxis dataKey={sumbuX} tick={SUMBU} tickFormatter={labelX} tickLine={false} axisLine={{ stroke: '#DFE6EF' }} minTickGap={16} />
          <YAxis yAxisId="kiri" tick={SUMBU} tickLine={false} axisLine={false} allowDecimals={false} width={44} />
          {adaKanan ? (
            <YAxis yAxisId="kanan" orientation="right" tick={SUMBU} tickLine={false} axisLine={false} allowDecimals={false} width={36} />
          ) : null}
          <Tooltip content={<TooltipIsi labelX={labelX} />} />
          <Legend
            verticalAlign="top"
            height={28}
            iconType="plainline"
            wrapperStyle={{ fontSize: 12, cursor: 'pointer' }}
            onClick={(e) => {
              const k = String((e as { dataKey?: unknown }).dataKey ?? '');
              setSembunyi((x) => (x.includes(k) ? x.filter((y) => y !== k) : [...x, k]));
            }}
          />
          {seri.map((s) => (
            <Line
              key={s.kunci}
              yAxisId={s.kanan ? 'kanan' : 'kiri'}
              dataKey={s.kunci}
              name={s.label}
              stroke={s.warna}
              strokeWidth={2}
              strokeDasharray={s.kanan ? '5 4' : undefined}
              dot={data.length <= 14 ? { r: 3 } : false}
              hide={sembunyi.includes(s.kunci)}
              isAnimationActive={animasi}
              animationDuration={300}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Batang horizontal untuk sumber, perangkat, dll. (hindari diagram lingkaran). */
export function GrafikBatangHorizontal({
  data,
  kunciLabel,
  kunciNilai,
  labelNilai,
}: {
  data: object[];
  kunciLabel: string;
  kunciNilai: string;
  labelNilai: string;
}) {
  const animasi = useAnimasi();
  const tinggi = Math.max(160, data.length * 40 + 20);
  return (
    <div style={{ height: tinggi }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data as Array<Record<string, unknown>>} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid stroke="#DFE6EF" horizontal={false} />
          <XAxis type="number" tick={SUMBU} tickLine={false} axisLine={false} allowDecimals={false} />
          <YAxis type="category" dataKey={kunciLabel} tick={SUMBU} tickLine={false} axisLine={false} width={110} />
          <Tooltip content={<TooltipIsi labelX={(x) => x} />} cursor={{ fill: '#F4F7FB' }} />
          <Bar
            dataKey={kunciNilai}
            name={labelNilai}
            fill={WARNA_KATEGORI[0]}
            radius={[0, 4, 4, 0]}
            isAnimationActive={animasi}
            animationDuration={300}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Batang bertumpuk per periode (baru vs kembali): biru dan tosca. */
export function GrafikBatangTumpuk({
  data,
  sumbuX,
  labelX,
  seri,
}: {
  data: object[];
  sumbuX: string;
  labelX: (x: string) => string;
  seri: Array<{ kunci: string; label: string; warna: string }>;
}) {
  const animasi = useAnimasi();
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data as Array<Record<string, unknown>>} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="#DFE6EF" vertical={false} />
          <XAxis dataKey={sumbuX} tick={SUMBU} tickFormatter={labelX} tickLine={false} axisLine={{ stroke: '#DFE6EF' }} minTickGap={16} />
          <YAxis tick={SUMBU} tickLine={false} axisLine={false} allowDecimals={false} width={44} />
          <Tooltip content={<TooltipIsi labelX={labelX} />} cursor={{ fill: '#F4F7FB' }} />
          <Legend verticalAlign="top" height={28} wrapperStyle={{ fontSize: 12 }} />
          {seri.map((s, i) => (
            <Bar
              key={s.kunci}
              dataKey={s.kunci}
              name={s.label}
              stackId="tumpuk"
              fill={s.warna}
              radius={i === seri.length - 1 ? [4, 4, 0, 0] : undefined}
              isAnimationActive={animasi}
              animationDuration={300}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
