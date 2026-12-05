'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { CloseIcon, SlidersIcon } from '@/components/ui/icons';
import { Select } from '@/components/ui/input';
import { cn, formatJam } from '@/lib/format';
import { formatSurfaceLabel } from '@/lib/pricing';
import { formatWibDateLabel } from '@/lib/timezone';
import type { CourtTypeFilter, VenueSearchFilters, VenueSortOption } from '@/lib/venues';
import type { CourtSurface } from '@/lib/store';

export interface FacilityOption {
  slug: string;
  nama: string;
}

export interface VenueFiltersProps {
  filters: VenueSearchFilters;
  todayStr: string;
  kecamatans: string[];
  facilities: FacilityOption[];
  /** Terapkan perubahan filter (disimpan di query string oleh pemanggil). */
  onChange: (next: VenueSearchFilters) => void;
  /** Jumlah venue untuk filter tertentu, dipakai tombol "Tampilkan {n} venue". */
  countResults: (filters: VenueSearchFilters) => number;
}

const SURFACE_OPTIONS: Array<{ value: CourtSurface | 'all'; label: string }> = [
  { value: 'all', label: 'Semua permukaan' },
  { value: 'hard_court', label: 'Hard Court' },
  { value: 'clay', label: 'Clay' },
  { value: 'rumput_sintetis', label: 'Rumput Sintetis' },
];

const TYPE_OPTIONS: Array<{ value: CourtTypeFilter; label: string }> = [
  { value: 'all', label: 'Indoor & outdoor' },
  { value: 'indoor', label: 'Indoor' },
  { value: 'outdoor', label: 'Outdoor' },
];

const SORT_OPTIONS: Array<{ value: VenueSortOption; label: string }> = [
  { value: 'terdekat', label: 'Terdekat' },
  { value: 'harga_terendah', label: 'Harga terendah' },
  { value: 'slot_terbanyak', label: 'Slot kosong terbanyak' },
];

/** Filter bawaan: semua area, hanya venue yang bisa dibooking, tanggal hari ini. */
export function defaultFilters(todayStr: string, urut: VenueSortOption): VenueSearchFilters {
  return {
    area: '',
    tanggal: todayStr,
    jam: null,
    permukaan: 'all',
    tipe: 'all',
    fasilitas: [],
    urut,
    hanyaBooking: true,
  };
}

export interface ActiveFilter {
  key: string;
  label: string;
  /** Filter setelah filter ini dihapus. */
  remove: (filters: VenueSearchFilters) => VenueSearchFilters;
}

/** Daftar filter yang menyimpang dari bawaan, untuk chip "aktif" dan badge jumlah. */
export function getActiveFilters(
  filters: VenueSearchFilters,
  todayStr: string,
  facilities: FacilityOption[],
): ActiveFilter[] {
  const active: ActiveFilter[] = [];
  if (filters.area) {
    active.push({ key: 'area', label: filters.area, remove: (f) => ({ ...f, area: '' }) });
  }
  if (filters.permukaan !== 'all') {
    active.push({
      key: 'permukaan',
      label: formatSurfaceLabel(filters.permukaan),
      remove: (f) => ({ ...f, permukaan: 'all' }),
    });
  }
  if (filters.tipe !== 'all') {
    active.push({
      key: 'tipe',
      label: filters.tipe === 'indoor' ? 'Indoor' : 'Outdoor',
      remove: (f) => ({ ...f, tipe: 'all' }),
    });
  }
  for (const slug of filters.fasilitas) {
    active.push({
      key: `fasilitas-${slug}`,
      label: facilities.find((fac) => fac.slug === slug)?.nama ?? slug,
      remove: (f) => ({ ...f, fasilitas: f.fasilitas.filter((s) => s !== slug) }),
    });
  }
  if (!filters.hanyaBooking) {
    active.push({
      key: 'booking',
      label: 'Termasuk belum bermitra',
      remove: (f) => ({ ...f, hanyaBooking: true }),
    });
  }
  if (filters.tanggal !== todayStr) {
    const label = formatWibDateLabel(filters.tanggal, todayStr);
    active.push({
      key: 'tanggal',
      label: `${label.shortDay}, ${label.shortDate}`,
      remove: (f) => ({ ...f, tanggal: todayStr }),
    });
  }
  if (filters.jam !== null) {
    active.push({
      key: 'jam',
      label: `Jam ${formatJam(filters.jam)}`,
      remove: (f) => ({ ...f, jam: null }),
    });
  }
  return active;
}

function CountBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className="rounded-pill bg-navy-900 text-surface inline-flex min-w-[20px] items-center justify-center px-1.5 text-[12px] leading-5 font-bold">
      {count}
    </span>
  );
}

/** Pilihan tunggal berbentuk daftar (radio). */
function RadioList<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  columns = 1,
}: {
  legend: string;
  name: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  columns?: 1 | 2;
}) {
  return (
    <fieldset>
      <legend className="text-ink text-[14px] font-bold">{legend}</legend>
      <div className={cn('mt-2 grid gap-1.5', columns === 2 && 'grid-cols-2')}>
        {options.map((opt) => {
          const checked = value === opt.value;
          return (
            <label
              key={opt.value}
              className={cn(
                'rounded-control duration-fast flex min-h-[44px] cursor-pointer items-center gap-2.5 border px-3 text-[14px] transition-colors',
                checked
                  ? 'text-ink border-blue-600 bg-sky-100 font-semibold'
                  : 'border-border text-ink hover:bg-bg',
              )}
            >
              <input
                type="radio"
                name={name}
                value={opt.value}
                checked={checked}
                onChange={() => onChange(opt.value)}
                className="accent-navy-900 h-4 w-4 shrink-0"
              />
              <span className="min-w-0">{opt.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function FacilityChecklist({
  facilities,
  selected,
  onToggle,
}: {
  facilities: FacilityOption[];
  selected: string[];
  onToggle: (slug: string) => void;
}) {
  return (
    <fieldset>
      <legend className="text-ink text-[14px] font-bold">Fasilitas</legend>
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {facilities.map((fac) => {
          const checked = selected.includes(fac.slug);
          return (
            <label
              key={fac.slug}
              className={cn(
                'rounded-control duration-fast flex min-h-[44px] cursor-pointer items-center gap-2.5 border px-3 text-[14px] transition-colors',
                checked
                  ? 'text-ink border-blue-600 bg-sky-100 font-semibold'
                  : 'border-border text-ink hover:bg-bg',
              )}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(fac.slug)}
                className="accent-navy-900 h-4 w-4 shrink-0"
              />
              <span className="min-w-0">{fac.nama}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function BookingToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const labelId = useId();
  return (
    <div className="flex min-h-[44px] items-center justify-between gap-3">
      <span id={labelId} className="text-ink text-[14px] font-bold">
        Hanya yang bisa dibooking
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        onClick={() => onChange(!checked)}
        className="inline-flex min-h-[44px] min-w-[52px] cursor-pointer items-center justify-center"
      >
        <span
          aria-hidden="true"
          className={cn(
            'duration-fast relative inline-block h-7 w-12 rounded-full transition-colors',
            checked ? 'bg-navy-900' : 'bg-border-strong',
          )}
        >
          <span
            className={cn(
              'bg-surface duration-fast ease-out-expo absolute top-1 left-1 h-5 w-5 rounded-full shadow transition-transform',
              checked ? 'translate-x-5' : 'translate-x-0',
            )}
          />
        </span>
      </button>
    </div>
  );
}

/** Isi filter lanjutan: tipe, fasilitas, dan toggle booking (sheet HP & popover desktop). */
function MoreFilterFields({
  value,
  facilities,
  onChange,
  namePrefix,
}: {
  value: VenueSearchFilters;
  facilities: FacilityOption[];
  onChange: (next: VenueSearchFilters) => void;
  namePrefix: string;
}) {
  return (
    <div className="space-y-5">
      <RadioList
        legend="Tipe"
        name={`${namePrefix}-tipe`}
        value={value.tipe}
        options={TYPE_OPTIONS}
        onChange={(tipe) => onChange({ ...value, tipe })}
        columns={2}
      />
      <FacilityChecklist
        facilities={facilities}
        selected={value.fasilitas}
        onToggle={(slug) =>
          onChange({
            ...value,
            fasilitas: value.fasilitas.includes(slug)
              ? value.fasilitas.filter((s) => s !== slug)
              : [...value.fasilitas, slug],
          })
        }
      />
      <BookingToggle
        checked={value.hanyaBooking}
        onChange={(hanyaBooking) => onChange({ ...value, hanyaBooking })}
      />
    </div>
  );
}

function SortSelect({
  value,
  onChange,
  className,
}: {
  value: VenueSortOption;
  onChange: (v: VenueSortOption) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <Select
        name="filter-urut"
        aria-label="Urutkan"
        value={value}
        onChange={(e) => onChange(e.target.value as VenueSortOption)}
      >
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            Urutkan: {opt.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** Popover desktop "Filter lainnya". Non-modal: Escape / klik di luar menutup. */
function MorePopover({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <Button
        ref={buttonRef}
        variant="secondary"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <SlidersIcon className="h-4 w-4 text-blue-600" />
        Filter lainnya
        <CountBadge count={count} />
      </Button>
      <div
        id={panelId}
        role="dialog"
        aria-label="Filter lainnya"
        hidden={!open}
        className="rounded-card border-border bg-surface absolute top-full left-0 z-30 mt-2 w-[380px] border p-4 shadow-[var(--shadow-card)]"
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Baris filter ringkas (PRD F-01..F-03). HP: tombol "Filter" (bottom sheet) + urutan.
 * Desktop: dropdown kecamatan & permukaan, popover "Filter lainnya", dan urutan.
 * Di bawahnya hanya filter yang aktif, sebagai chip yang bisa dihapus.
 */
export function VenueFilters({
  filters,
  todayStr,
  kecamatans,
  facilities,
  onChange,
  countResults,
}: VenueFiltersProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState<VenueSearchFilters>(filters);

  const active = getActiveFilters(filters, todayStr, facilities);
  const moreCount =
    (filters.tipe !== 'all' ? 1 : 0) + filters.fasilitas.length + (filters.hanyaBooking ? 0 : 1);
  const draftCount = sheetOpen ? countResults(draft) : 0;

  function openSheet() {
    setDraft(filters);
    setSheetOpen(true);
  }

  function resetAll() {
    onChange(defaultFilters(todayStr, filters.urut));
  }

  const areaOptions = [
    { value: '', label: 'Semua area' },
    ...kecamatans.map((k) => ({ value: k, label: k })),
  ];
  // Kecocokan area tidak peka huruf besar/kecil (sama dengan query store).
  const areaValue = kecamatans.find((k) => k.toLowerCase() === filters.area.toLowerCase()) ?? '';
  const draftArea = kecamatans.find((k) => k.toLowerCase() === draft.area.toLowerCase()) ?? '';

  return (
    <div className="mt-6">
      {/* HP: satu baris */}
      <div className="flex items-center gap-2 md:hidden">
        <Button
          variant="secondary"
          onClick={openSheet}
          aria-haspopup="dialog"
          aria-label={active.length > 0 ? `Filter, ${active.length} aktif` : 'Filter'}
          className="shrink-0"
        >
          <SlidersIcon className="h-4 w-4 text-blue-600" />
          Filter
          <CountBadge count={active.length} />
        </Button>
        <SortSelect
          className="min-w-0 flex-1"
          value={filters.urut}
          onChange={(urut) => onChange({ ...filters, urut })}
        />
      </div>

      {/* Desktop: satu baris ringkas */}
      <div className="hidden items-center gap-2.5 md:flex">
        <div className="w-[200px]">
          <Select
            name="filter-area"
            aria-label="Kecamatan"
            value={areaValue}
            onChange={(e) => onChange({ ...filters, area: e.target.value })}
          >
            {areaOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-[200px]">
          <Select
            name="filter-permukaan"
            aria-label="Permukaan"
            value={filters.permukaan}
            onChange={(e) =>
              onChange({ ...filters, permukaan: e.target.value as CourtSurface | 'all' })
            }
          >
            {SURFACE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </Select>
        </div>
        <MorePopover count={moreCount}>
          <MoreFilterFields
            value={filters}
            facilities={facilities}
            onChange={onChange}
            namePrefix="popover"
          />
        </MorePopover>
        <SortSelect
          className="ml-auto w-[260px]"
          value={filters.urut}
          onChange={(urut) => onChange({ ...filters, urut })}
        />
      </div>

      {/* Filter aktif */}
      {active.length > 0 ? (
        <div
          className="mt-3 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter aktif"
        >
          {active.map((item) => (
            <span
              key={item.key}
              className="rounded-pill border-border-strong bg-surface text-ink inline-flex items-center border py-0.5 pl-3 text-[13px] font-semibold"
            >
              {item.label}
              <button
                type="button"
                onClick={() => onChange(item.remove(filters))}
                aria-label={`Hapus filter ${item.label}`}
                className="text-muted hover:text-ink inline-flex min-h-[44px] min-w-[40px] cursor-pointer items-center justify-center"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex min-h-[44px] cursor-pointer items-center px-1 text-[14px] font-semibold text-blue-600 underline-offset-2 hover:underline"
          >
            Reset semua
          </button>
        </div>
      ) : null}

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Filter venue"
        footer={
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              onClick={() => setDraft(defaultFilters(todayStr, draft.urut))}
            >
              Reset
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              onClick={() => {
                onChange(draft);
                setSheetOpen(false);
              }}
            >
              <span aria-live="polite">Tampilkan {draftCount} venue</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-5">
          <RadioList
            legend="Kecamatan"
            name="sheet-area"
            value={draftArea}
            options={areaOptions}
            onChange={(area) => setDraft({ ...draft, area })}
            columns={2}
          />
          <RadioList
            legend="Permukaan"
            name="sheet-permukaan"
            value={draft.permukaan}
            options={SURFACE_OPTIONS.map((o) => (o.value === 'all' ? { ...o, label: 'Semua' } : o))}
            onChange={(permukaan) => setDraft({ ...draft, permukaan })}
            columns={2}
          />
          <MoreFilterFields
            value={draft}
            facilities={facilities}
            onChange={setDraft}
            namePrefix="sheet"
          />
        </div>
      </BottomSheet>
    </div>
  );
}
