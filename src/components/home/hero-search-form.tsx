'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { SearchIcon } from '@/components/ui/icons';
import { Select } from '@/components/ui/input';
import { track } from '@/lib/analytics/klien';
import { formatJam } from '@/lib/format';
import { formatWibDateLabel, getWibTodayString } from '@/lib/timezone';
import {
  buildVenueSearchQuery,
  parseVenueSearchParams,
  type VenueSearchFilters,
} from '@/lib/venues';

export interface HeroSearchFormProps {
  kecamatans: string[];
  dateOptions: string[];
  /** `null` saat build/hydration: pilihan tanggal baru diisi setelah halaman terbuka di browser. */
  todayStr: string | null;
  initialFilters: VenueSearchFilters | null;
}

const HOURS = Array.from({ length: 16 }, (_, idx) => idx + 6); // 06.00 - 21.00

/**
 * Form pencarian di bagian bawah hero beranda (DESIGN.md §6.1 & §9.2).
 * Nilai tanggal kosong berarti "hari ini".
 */
export function HeroSearchForm({
  kecamatans,
  dateOptions,
  todayStr,
  initialFilters,
}: HeroSearchFormProps) {
  const router = useRouter();
  const [area, setArea] = useState(initialFilters?.area ?? '');
  const [tanggal, setTanggal] = useState(
    initialFilters && initialFilters.tanggal !== todayStr ? initialFilters.tanggal : '',
  );
  const [jam, setJam] = useState(
    initialFilters?.jam !== null && initialFilters?.jam !== undefined
      ? String(initialFilters.jam)
      : '',
  );

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const today = todayStr ?? getWibTodayString();
    const base = initialFilters ?? parseVenueSearchParams({}, today);
    const nextFilters: VenueSearchFilters = {
      ...base,
      area,
      tanggal: tanggal || today,
      jam: jam ? Number.parseInt(jam, 10) : null,
    };
    const qs = buildVenueSearchQuery(nextFilters, today);
    track('search', {
      properti: {
        kecamatan: area || null,
        tanggal: nextFilters.tanggal,
        jam: nextFilters.jam,
      },
    });
    router.push(qs ? `/?${qs}#daftar-venue` : '/#daftar-venue');
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Cari lapangan tenis di Semarang"
      className="rounded-card border-border bg-bg border p-4 shadow-[var(--shadow-card)] sm:p-5"
    >
      <div className="grid gap-3 md:grid-cols-[1.2fr_1.2fr_1fr_auto] md:items-end">
        <Select
          name="area"
          label="Area / Kecamatan"
          value={area}
          onChange={(e) => setArea(e.target.value)}
        >
          <option value="">Semua kecamatan di Semarang</option>
          {kecamatans.map((kec) => (
            <option key={kec} value={kec}>
              {kec}
            </option>
          ))}
        </Select>

        <Select
          name="tanggal"
          label="Tanggal main"
          value={tanggal}
          onChange={(e) => setTanggal(e.target.value)}
        >
          {todayStr === null ? <option value="">Hari ini</option> : null}
          {todayStr !== null
            ? dateOptions.map((dateStr) => {
                const label = formatWibDateLabel(dateStr, todayStr);
                return (
                  <option key={dateStr} value={dateStr === todayStr ? '' : dateStr}>
                    {label.shortDay}, {label.shortDate}
                  </option>
                );
              })
            : null}
        </Select>

        <Select
          name="jam"
          label="Jam mulai (WIB)"
          value={jam}
          onChange={(e) => setJam(e.target.value)}
        >
          <option value="">Semua jam</option>
          {HOURS.map((hour) => (
            <option key={hour} value={String(hour)}>
              {formatJam(hour)} WIB
            </option>
          ))}
        </Select>

        <Button type="submit" variant="primary" className="w-full md:w-auto">
          <SearchIcon className="h-4 w-4" />
          Cari Lapangan
        </Button>
      </div>
    </form>
  );
}
