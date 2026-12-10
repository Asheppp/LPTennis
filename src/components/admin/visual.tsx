import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatAngka, formatPersen } from '@/lib/admin/rentang';
import { formatJam } from '@/lib/format';
import { cn } from '@/lib/format';

/** Komponen tampilan admin tanpa interaksi (server component). */

const LABEL_CORONG: Record<string, string> = {
  kunjungan: 'Kunjungan',
  lihat_venue: 'Lihat venue',
  pilih_jam: 'Pilih jam',
  isi_data: 'Isi data',
  booking_diajukan: 'Booking diajukan',
  wa_dibuka: 'Konfirmasi WA dibuka',
  dikonfirmasi: 'Dikonfirmasi admin',
  lunas: 'Lunas',
};

/** Corong booking (AD-16): batang menurun, % dari awal dan dari langkah sebelumnya. */
export function Corong({ langkah }: { langkah: Array<{ langkah: string; jumlah: number }> }) {
  const awal = langkah[0]?.jumlah ?? 0;
  const maks = Math.max(1, ...langkah.map((l) => l.jumlah));
  // Penurunan terbesar (persen) disorot.
  let idxTerbesar = -1;
  let turunTerbesar = 0;
  langkah.forEach((l, i) => {
    if (i === 0) return;
    const sebelum = langkah[i - 1]!.jumlah;
    if (sebelum > 0) {
      const turun = (sebelum - l.jumlah) / sebelum;
      if (turun > turunTerbesar) {
        turunTerbesar = turun;
        idxTerbesar = i;
      }
    }
  });

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-[14px]">
        <caption className="sr-only">Corong booking: jumlah dan persen yang lanjut di tiap langkah</caption>
        <thead>
          <tr className="bg-[#F7F9FC]">
            <th scope="col" className="text-muted px-3 py-2 text-left text-[12px] font-semibold uppercase">Langkah</th>
            <th scope="col" className="text-muted w-[40%] px-3 py-2 text-left text-[12px] font-semibold uppercase">
              <span className="sr-only">Batang</span>
            </th>
            <th scope="col" className="text-muted px-3 py-2 text-right text-[12px] font-semibold uppercase">Jumlah</th>
            <th scope="col" className="text-muted px-3 py-2 text-right text-[12px] font-semibold uppercase">Dari awal</th>
            <th scope="col" className="text-muted px-3 py-2 text-right text-[12px] font-semibold uppercase">Dari sebelumnya</th>
          </tr>
        </thead>
        <tbody>
          {langkah.map((l, i) => {
            const sebelum = i > 0 ? langkah[i - 1]!.jumlah : null;
            const sorot = i === idxTerbesar;
            return (
              <tr key={l.langkah} className={cn('border-border border-t', sorot && 'bg-[#FEF3F2]')}>
                <th scope="row" className="text-ink px-3 py-2 text-left font-medium">
                  {LABEL_CORONG[l.langkah] ?? l.langkah}
                  {i === 4 ? (
                    <span className="text-muted block text-[11px] font-normal">dari tabel booking (lengkap)</span>
                  ) : null}
                  {sorot ? <span className="block text-[11px] font-semibold text-[#B91C1C]">Penurunan terbesar</span> : null}
                </th>
                <td className="px-3 py-2">
                  <div className="h-3 rounded-full bg-[#EAF5FF]">
                    <div
                      className="h-3 rounded-full bg-[#1D4E89]"
                      style={{ width: `${Math.max(l.jumlah > 0 ? 2 : 0, (l.jumlah / maks) * 100)}%` }}
                    />
                  </div>
                </td>
                <td className="text-ink px-3 py-2 text-right font-semibold tabular-nums">{formatAngka(l.jumlah)}</td>
                <td className="text-muted px-3 py-2 text-right tabular-nums">
                  {awal > 0 ? formatPersen(Math.round((l.jumlah / awal) * 1000) / 10) : '–'}
                </td>
                <td className="text-muted px-3 py-2 text-right tabular-nums">
                  {sebelum && sebelum > 0 ? formatPersen(Math.round((l.jumlah / sebelum) * 1000) / 10) : '–'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const SKALA = ['#EAF5FF', '#B9DCF7', '#7FB4E3', '#3F7FC0', '#1D4E89', '#0B2545'];
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

/** Heatmap 7 hari × jam (DESIGN-ADMIN §4 skala berurutan), angka di dalam sel. */
export function Heatmap({
  sel,
  jamAwal = 5,
  jamAkhir = 23,
  satuan,
}: {
  sel: Array<{ hari: number; jam: number; nilai: number }>;
  jamAwal?: number;
  jamAkhir?: number;
  satuan: string;
}) {
  const peta = new Map(sel.map((s) => [`${s.hari}-${s.jam}`, s.nilai]));
  const maks = Math.max(0, ...sel.map((s) => s.nilai));
  const jam = Array.from({ length: jamAkhir - jamAwal + 1 }, (_, i) => jamAwal + i);
  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-[3px] text-[11px]">
        <caption className="sr-only">Jumlah {satuan} per hari dan jam (WIB)</caption>
        <thead>
          <tr>
            <th scope="col" className="sr-only">Hari</th>
            {jam.map((j) => (
              <th key={j} scope="col" className="text-muted w-8 font-medium">
                {formatJam(j).slice(0, 2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HARI.map((h, i) => (
            <tr key={h}>
              <th scope="row" className="text-muted pr-1 text-left font-medium">{h}</th>
              {jam.map((j) => {
                const n = peta.get(`${i + 1}-${j}`) ?? 0;
                const tingkat = n === 0 || maks === 0 ? -1 : Math.min(5, Math.floor((n / maks) * 5.999));
                return (
                  <td
                    key={j}
                    title={`${h} ${formatJam(j)}: ${formatAngka(n)} ${satuan}`}
                    className={cn(
                      'h-7 w-8 rounded-[4px] text-center tabular-nums',
                      tingkat === -1 && 'border border-[#DFE6EF] bg-[#F4F7FB] text-transparent',
                      tingkat >= 3 ? 'text-white' : 'text-ink',
                    )}
                    style={tingkat >= 0 ? { backgroundColor: SKALA[tingkat] } : undefined}
                  >
                    {n > 0 ? n : <span className="sr-only">0</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Warna status booking (DESIGN-ADMIN §4): latar 12% + titik + teks, tidak hanya warna. */
const STATUS: Record<string, { label: string; warna: string }> = {
  menunggu_konfirmasi: { label: 'Menunggu konfirmasi', warna: '#7F6BB8' },
  menunggu_bayar: { label: 'Menunggu bayar', warna: '#B7791F' },
  lunas: { label: 'Lunas', warna: '#1D4E89' },
  selesai: { label: 'Selesai', warna: '#15803D' },
  ditolak: { label: 'Ditolak', warna: '#66768A' },
  batal: { label: 'Batal', warna: '#66768A' },
  hangus: { label: 'Hangus', warna: '#66768A' },
  menunggu: { label: 'Menunggu', warna: '#B7791F' },
  diproses: { label: 'Diproses', warna: '#1D4E89' },
  dicairkan: { label: 'Dicairkan', warna: '#15803D' },
  disetujui: { label: 'Disetujui', warna: '#15803D' },
  refund: { label: 'Refund', warna: '#B91C1C' },
};

const TEKS_STATUS: Record<string, string> = {
  '#B7791F': '#7A5110',
  '#7F6BB8': '#5B4894',
  '#66768A': '#4B596B',
};

export function Badge({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: status, warna: '#66768A' };
  return (
    <span
      className="rounded-pill inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap"
      style={{ backgroundColor: `${s.warna}1F`, color: TEKS_STATUS[s.warna] ?? s.warna }}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: s.warna }} />
      {s.label}
    </span>
  );
}

export function Panel({
  judul,
  keterangan,
  aksi,
  children,
  className,
}: {
  judul: string;
  keterangan?: string;
  aksi?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('border-border min-w-0 rounded-[14px] border bg-white p-4 sm:p-5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-ink text-[15px] font-bold">{judul}</h2>
          {keterangan ? <p className="text-muted text-[12px]">{keterangan}</p> : null}
        </div>
        {aksi}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function Konten({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">{children}</div>;
}

/** Paginasi (DESIGN-ADMIN §5.4): "Menampilkan 1–25 dari 312". */
export function Paginasi({
  total,
  hal,
  perHal,
  href,
}: {
  total: number;
  hal: number;
  perHal: number;
  href: (hal: number) => string;
}) {
  if (total === 0) return null;
  const awal = (hal - 1) * perHal + 1;
  const akhir = Math.min(total, hal * perHal);
  const jumlahHal = Math.max(1, Math.ceil(total / perHal));
  const kelas =
    'rounded-control border-border-strong text-ink inline-flex min-h-[36px] items-center border px-3 text-[13px] font-semibold';
  return (
    <nav aria-label="Halaman" className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
      <p className="text-muted tabular-nums">
        Menampilkan {formatAngka(awal)}–{formatAngka(akhir)} dari {formatAngka(total)}
      </p>
      <div className="flex gap-2">
        {hal > 1 ? (
          <Link href={href(hal - 1)} className={kelas}>
            ‹ Sebelumnya
          </Link>
        ) : null}
        {hal < jumlahHal ? (
          <Link href={href(hal + 1)} className={kelas}>
            Berikutnya ›
          </Link>
        ) : null}
      </div>
    </nav>
  );
}

/** Pesan error halaman tanpa teks teknis mentah (DESIGN-ADMIN §5.7). */
export function GagalMuat({ pesan }: { pesan?: string }) {
  return (
    <div role="alert" className="border-danger-border bg-danger-bg rounded-[14px] border p-5 text-center">
      <p className="text-danger text-[15px] font-semibold">Data gagal dimuat.</p>
      <p className="text-muted mt-1 text-[13px]">{pesan ?? 'Periksa koneksi lalu coba lagi.'}</p>
      <a href="" className="mt-3 inline-flex font-semibold text-blue-600 hover:underline">
        Coba lagi
      </a>
    </div>
  );
}

export function Tabel({
  children,
  minLebar = 640,
  label = 'Tabel, geser ke samping untuk kolom lain',
}: {
  children: ReactNode;
  minLebar?: number;
  label?: string;
}) {
  // Wadah gulir harus bisa difokus supaya pengguna keyboard bisa menggeser tabel (axe
  // scrollable-region-focusable); role region + label memberi nama saat difokus.
  return (
    <div
      className="focus-visible:outline-navy-900 overflow-x-auto rounded-[6px] focus-visible:outline-2 focus-visible:outline-offset-2"
      tabIndex={0}
      role="region"
      aria-label={label}
    >
      <table className="w-full border-collapse text-[14px]" style={{ minWidth: minLebar }}>
        {children}
      </table>
    </div>
  );
}

export function Th({ children, angka }: { children?: ReactNode; angka?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        'text-muted sticky top-0 bg-[#F7F9FC] px-3 py-2 text-[12px] font-semibold uppercase',
        angka ? 'text-right' : 'text-left',
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  angka,
  className,
}: {
  children?: ReactNode;
  angka?: boolean;
  className?: string;
}) {
  return (
    <td className={cn('text-ink px-3 py-2.5', angka && 'text-right tabular-nums', className)}>{children}</td>
  );
}
