import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VenueBookingSection } from '@/components/venue/venue-booking-section';
import { formatJam, formatRupiah } from '@/lib/format';
import { getDemoState, getVenueDetailBySlug, resetDemoState } from '@/lib/store';
import { createBooking } from '@/lib/store/booking';
import { getWibTodayString } from '@/lib/timezone';
import type { VenueDetailData } from '@/lib/venues';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}));

// Aksi bayar dipalsukan supaya bisa dibandingkan argumennya; validasi asli tetap dipakai.
vi.mock('@/lib/store/booking', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/store/booking')>();
  return { ...actual, createBooking: vi.fn(() => ({ kode: 'LPT-UJI01' })) };
});

/** Senin 7 Des 2026 pukul 08.00 WIB: ada jam off-peak (pagi) dan prime time (mulai 16.00). */
const NOW = new Date('2026-12-07T01:00:00.000Z');
const SLUG = 'onosant-tennis-court';

function loadVenue(): { venue: VenueDetailData; todayStr: string } {
  const venue = getVenueDetailBySlug(getDemoState(), SLUG, NOW)!;
  return { venue, todayStr: getWibTodayString(NOW) };
}

function renderSection() {
  const { venue, todayStr } = loadVenue();
  render(<VenueBookingSection venue={venue} todayStr={todayStr} />);
  return venue;
}

/** Jam kosong pertama berstatus `status` di lapangan ke-`courtIndex` hari pertama. */
function pickHour(venue: VenueDetailData, courtIndex: number, status: 'empty' | 'prime', skip = 0) {
  const court = venue.scheduleDays[0]!.courts[courtIndex]!;
  const slot = court.slots.filter((s) => s.status === status)[skip];
  if (!slot) throw new Error(`Tidak ada slot ${status} di lapangan ${courtIndex}`);
  return slot;
}

function clickHour(hour: number) {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Jam ${formatJam(hour)},`) }));
}

function barTotal() {
  return screen.getByTestId('mobile-bar-total').textContent;
}

function summaryTotal() {
  return screen.getByTestId('summary-total').textContent;
}

function fillPemesan(nama = 'Raka Pratama', noWa = '081234567890') {
  fireEvent.change(screen.getByLabelText('Nama lengkap'), { target: { value: nama } });
  fireEvent.change(screen.getByLabelText('Nomor WhatsApp'), { target: { value: noWa } });
}

describe('bar bawah HP mengikuti ringkasan booking', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    resetDemoState();
    push.mockClear();
    vi.mocked(createBooking).mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('belum pilih jam: menampilkan harga mulai dan tombol Pilih jadwal', () => {
    const venue = renderSection();
    const bar = screen.getByTestId('mobile-booking-bar');
    expect(bar).toHaveAttribute('data-state', 'kosong');
    expect(bar).toHaveTextContent(formatRupiah(venue.startingPrice));
    expect(within(bar).getByRole('button', { name: 'Pilih jadwal' })).toBeInTheDocument();
  });

  it('total bar = total ringkasan: off-peak + prime + add-on', () => {
    const venue = renderSection();
    const offPeak = pickHour(venue, 0, 'empty');
    const prime = pickHour(venue, 0, 'prime');
    expect(prime.price).toBeGreaterThan(offPeak.price);
    clickHour(offPeak.hour);
    clickHour(prime.hour);
    const addon = venue.addons[0]!;
    fireEvent.click(screen.getByRole('button', { name: `Tambah ${addon.nama}` }));

    const expected = offPeak.price + prime.price + addon.harga;
    expect(summaryTotal()).toBe(formatRupiah(expected));
    expect(barTotal()).toBe(`Total ${summaryTotal()}`);
    expect(screen.getByTestId('mobile-booking-bar')).toHaveTextContent(
      `2 jam · ${venue.courts[0]!.nama}`,
    );
  });

  it('total bar = total ringkasan: lapangan lain, dua jam prime, beberapa add-on', () => {
    const venue = renderSection();
    const courtIndex = venue.courts.length - 1;
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(`^${venue.courts[courtIndex]!.nama}`) }),
    );
    const a = pickHour(venue, courtIndex, 'prime', 0);
    const b = pickHour(venue, courtIndex, 'prime', 1);
    clickHour(a.hour);
    clickHour(b.hour);
    let addonsTotal = 0;
    for (const addon of venue.addons) {
      fireEvent.click(screen.getByRole('button', { name: `Tambah ${addon.nama}` }));
      fireEvent.click(screen.getByRole('button', { name: `Tambah ${addon.nama}` }));
      addonsTotal += addon.harga * 2;
    }

    expect(summaryTotal()).toBe(formatRupiah(a.price + b.price + addonsTotal));
    expect(barTotal()).toBe(`Total ${summaryTotal()}`);
  });

  it('total bar ikut berubah saat jam dilepas (satu jam off-peak, tanpa add-on)', () => {
    const venue = renderSection();
    const first = pickHour(venue, 0, 'empty', 0);
    const second = pickHour(venue, 0, 'empty', 1);
    clickHour(first.hour);
    clickHour(second.hour);
    clickHour(second.hour);
    expect(summaryTotal()).toBe(formatRupiah(first.price));
    expect(barTotal()).toBe(`Total ${summaryTotal()}`);
  });

  it('"Lanjut bayar" di bar menjalankan aksi yang sama dengan "Bayar Sekarang"', () => {
    const venue = renderSection();
    const hour = pickHour(venue, 0, 'empty').hour;

    clickHour(hour);
    fillPemesan();
    fireEvent.click(screen.getByRole('button', { name: 'Lanjut bayar' }));
    expect(createBooking).toHaveBeenCalledTimes(1);
    const fromBar = vi.mocked(createBooking).mock.calls[0]![0];
    expect(push).toHaveBeenLastCalledWith('/pembayaran?kode=LPT-UJI01');
    cleanup();

    renderSection();
    clickHour(hour);
    fillPemesan();
    fireEvent.click(screen.getByRole('button', { name: 'Bayar Sekarang' }));
    expect(createBooking).toHaveBeenCalledTimes(2);
    expect(vi.mocked(createBooking).mock.calls[1]![0]).toEqual(fromBar);
    expect(push).toHaveBeenLastCalledWith('/pembayaran?kode=LPT-UJI01');
  });

  it('data pemesan kosong: tidak lanjut, fokus ke nama dan error tampil di field', () => {
    const venue = renderSection();
    clickHour(pickHour(venue, 0, 'empty').hour);
    fireEvent.click(screen.getByRole('button', { name: 'Lanjut bayar' }));

    expect(createBooking).not.toHaveBeenCalled();
    const nama = screen.getByLabelText('Nama lengkap');
    expect(nama).toHaveFocus();
    expect(nama).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Isi nama lengkap pemesan.')).toBeInTheDocument();
  });

  it('nomor WhatsApp salah: fokus ke field WhatsApp', () => {
    const venue = renderSection();
    clickHour(pickHour(venue, 0, 'empty').hour);
    fillPemesan('Raka Pratama', '12345');
    fireEvent.click(screen.getByRole('button', { name: 'Lanjut bayar' }));

    expect(createBooking).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Nomor WhatsApp')).toHaveFocus();
    expect(screen.getByText(/Nomor WhatsApp tidak valid/)).toBeInTheDocument();
  });
});
