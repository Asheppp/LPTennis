import { useEffect } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ajukanBookingAction } from '@/app/booking/actions';
import { VenueBookingSection } from '@/components/venue/venue-booking-section';
import { formatJam, formatRupiah } from '@/lib/format';
import { getDemoState, getVenueDetailBySlug, resetDemoState } from '@/lib/store';
import { KATALOG_PROTOTIPE, setKatalog } from '@/lib/store/katalog';
import { getWibTodayString } from '@/lib/timezone';
import type { VenueDetailData } from '@/lib/venues';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn(), refresh: vi.fn() }),
}));

// Server action dipalsukan supaya argumennya bisa dibandingkan.
vi.mock('@/app/booking/actions', () => ({
  ajukanBookingAction: vi.fn(async () => ({
    ok: true,
    kode: 'LPT-UJI01',
    aksesToken: 'token-uji',
  })),
}));

// Realtime dan Turnstile butuh jaringan: diganti versi lokal.
const segarkan = vi.fn(async () => {});
const sesiMock = vi.fn<
  () => {
    user: {
      nama: string;
      peran: 'pemain' | 'mitra' | 'admin' | 'pemantau';
      autofill?: { nama: string; email: string; noWa: string | null } | null;
    } | null;
    memuat: boolean;
  }
>(() => ({ user: null, memuat: false }));
vi.mock('@/lib/auth/sesi-klien', () => ({ useSesi: () => sesiMock() }));
vi.mock('@/lib/store/jadwal-realtime', () => ({ useJadwalRealtime: () => segarkan }));
vi.mock('@/components/booking/turnstile', () => ({
  Turnstile: ({ onToken }: { onToken: (t: string) => void }) => {
    useEffect(() => onToken('token-turnstile'), [onToken]);
    return null;
  },
}));

/** Senin 7 Des 2026 pukul 08.00 WIB: ada jam off-peak (pagi) dan prime time (mulai 16.00). */
const NOW = new Date('2026-12-07T01:00:00.000Z');
const SLUG = 'onosant-tennis-court';

/** Katalog bersumber "supabase" (booking aktif), tanpa jam terisi. */
function pakaiKatalogSupabase() {
  setKatalog({ ...KATALOG_PROTOTIPE, sumber: 'supabase', slotTerisi: [] });
}

function renderSection(): VenueDetailData {
  const venue = getVenueDetailBySlug(getDemoState(), SLUG, NOW)!;
  render(<VenueBookingSection venue={venue} todayStr={getWibTodayString(NOW)} />);
  return venue;
}

function klikJam(hour: number) {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Jam ${formatJam(hour)},`) }));
}

function klikDurasi(jam: number) {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${jam} jam`) }));
}

function isiPemesan(nama = 'Raka Pratama', noWa = '081234567890', setuju = true) {
  fireEvent.change(screen.getByLabelText('Nama lengkap'), { target: { value: nama } });
  fireEvent.change(screen.getByLabelText('Nomor WhatsApp'), { target: { value: noWa } });
  if (setuju) fireEvent.click(screen.getByRole('checkbox'));
}

/** Tombol "Booking Sekarang" di kartu ringkasan (bukan yang di bar bawah HP). */
function tombolRingkasan(): HTMLElement {
  return document.getElementById('booking-submit-button')!;
}

async function tekan(tombol: HTMLElement) {
  await act(async () => {
    fireEvent.click(tombol);
  });
}

describe('booking lewat WhatsApp di halaman venue', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    sesiMock.mockReturnValue({ user: null, memuat: false });
    resetDemoState();
    pakaiKatalogSupabase();
    push.mockClear();
    segarkan.mockClear();
    vi.mocked(ajukanBookingAction).mockClear();
  });
  afterEach(() => {
    cleanup();
    setKatalog(KATALOG_PROTOTIPE);
    vi.useRealTimers();
  });

  it('belum memilih: bar menampilkan harga mulai dan tombol Pilih jadwal', () => {
    const venue = renderSection();
    const bar = screen.getByTestId('mobile-booking-bar');
    expect(bar).toHaveAttribute('data-state', 'kosong');
    expect(bar).toHaveTextContent(formatRupiah(venue.startingPrice));
    expect(within(bar).getByRole('button', { name: 'Pilih jadwal' })).toBeInTheDocument();
  });

  it('jam mulai + durasi + tambahan: perkiraan di bar sama dengan ringkasan', () => {
    const venue = renderSection();
    klikJam(9);
    klikDurasi(2);
    fireEvent.click(screen.getByRole('button', { name: `Tambah ${venue.addons[0]!.nama}` }));

    const slots = venue.scheduleDays[0]!.courts[0]!.slots;
    const sewa = slots
      .filter((s) => s.hour === 9 || s.hour === 10)
      .reduce((n, s) => n + s.price, 0);
    const harapan = formatRupiah(sewa + venue.addons[0]!.harga);

    expect(screen.getByTestId('summary-total')).toHaveTextContent(harapan);
    expect(screen.getByTestId('mobile-bar-total')).toHaveTextContent(`Perkiraan ${harapan}`);
    expect(screen.getByTestId('mobile-booking-bar')).toHaveTextContent(/^2 jam · Lapangan 1/);
    expect(screen.getByTestId('summary-jam')).toHaveTextContent('09.00 – 11.00 (2 jam)');
  });

  it('durasi yang melewati jam tutup dinonaktifkan dengan keterangan', () => {
    const venue = renderSection();
    const jamTerakhir = venue.jamTutup! - 1;
    klikJam(jamTerakhir);
    const dua = screen.getByRole('button', { name: /^2 jam/ });
    expect(dua).toBeDisabled();
    expect(dua).toHaveAccessibleName(
      `2 jam, tidak bisa: Lewat jam tutup ${formatJam(venue.jamTutup!)}`,
    );
    expect(screen.getByRole('button', { name: /^1 jam/ })).toBeEnabled();
  });

  it('"Booking Sekarang" di bar dan di ringkasan memanggil aksi yang sama lalu ke halaman konfirmasi', async () => {
    const venue = renderSection();
    klikJam(9);
    klikDurasi(2);
    isiPemesan();

    await tekan(
      within(screen.getByTestId('mobile-booking-bar')).getByRole('button', {
        name: 'Booking Sekarang',
      }),
    );
    expect(ajukanBookingAction).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/booking/LPT-UJI01?t=token-uji');
    const dariBar = vi.mocked(ajukanBookingAction).mock.calls[0]![0];
    expect(dariBar).toMatchObject({
      venueId: venue.id,
      venueSlug: SLUG,
      courtId: venue.courts[0]!.id,
      jamMulai: 9,
      durasi: 2,
      nama: 'Raka Pratama',
      noWa: '081234567890',
      setuju: true,
      turnstileToken: 'token-turnstile',
    });

    cleanup();
    push.mockClear();
    renderSection();
    klikJam(9);
    klikDurasi(2);
    isiPemesan();
    await tekan(tombolRingkasan());
    expect(vi.mocked(ajukanBookingAction).mock.calls[1]![0]).toEqual(dariBar);
  });

  it('nama kosong: fokus ke field nama dengan pesan, aksi tidak dipanggil', async () => {
    renderSection();
    klikJam(9);
    fireEvent.change(screen.getByLabelText('Nomor WhatsApp'), {
      target: { value: '081234567890' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    await tekan(
      within(screen.getByTestId('mobile-booking-bar')).getByRole('button', {
        name: 'Booking Sekarang',
      }),
    );
    expect(screen.getByLabelText('Nama lengkap')).toHaveFocus();
    expect(screen.getByText('Isi nama lengkap pemesan.')).toBeInTheDocument();
    expect(ajukanBookingAction).not.toHaveBeenCalled();
  });

  it('tanpa persetujuan data: pesan di checkbox, aksi tidak dipanggil', async () => {
    renderSection();
    klikJam(9);
    isiPemesan('Raka Pratama', '081234567890', false);
    await tekan(tombolRingkasan());
    expect(screen.getByRole('checkbox')).toHaveFocus();
    expect(
      screen.getByText('Centang persetujuan supaya booking bisa diproses.'),
    ).toBeInTheDocument();
    expect(ajukanBookingAction).not.toHaveBeenCalled();
  });

  it('JAM_SUDAH_DIAMBIL: pesan tampil, jadwal disegarkan, pilihan dikosongkan', async () => {
    vi.mocked(ajukanBookingAction).mockResolvedValueOnce({
      ok: false,
      kode: 'JAM_SUDAH_DIAMBIL',
      pesan: 'Jam 09.00 baru saja diambil orang lain.',
      jamBentrok: '09.00',
    });
    renderSection();
    klikJam(9);
    isiPemesan();
    await tekan(tombolRingkasan());
    expect(screen.getByRole('status')).toHaveTextContent('Jam 09.00 baru saja diambil orang lain.');
    expect(segarkan).toHaveBeenCalled();
    expect(screen.getByTestId('summary-jam')).toHaveTextContent('Belum dipilih');
    expect(push).not.toHaveBeenCalled();
  });

  it('mode prototipe (tanpa Supabase): form booking diganti keterangan', () => {
    setKatalog(KATALOG_PROTOTIPE);
    renderSection();
    expect(screen.queryByRole('button', { name: 'Booking Sekarang' })).not.toBeInTheDocument();
    expect(screen.getByText(/Booking online belum aktif/)).toBeInTheDocument();
  });

  it('pemain masuk: form data pemesan terisi otomatis dan tetap bisa diubah', () => {
    sesiMock.mockReturnValue({
      user: {
        nama: 'Sinta Dewi',
        peran: 'pemain',
        autofill: { nama: 'Sinta Dewi', email: 'sinta@contoh.com', noWa: '6281234567890' },
      },
      memuat: false,
    });
    renderSection();
    expect(screen.getByLabelText('Nama lengkap')).toHaveValue('Sinta Dewi');
    expect(screen.getByLabelText('Nomor WhatsApp')).toHaveValue('081234567890');
    expect(screen.getByLabelText('Email (opsional)')).toHaveValue('sinta@contoh.com');

    fireEvent.change(screen.getByLabelText('Nama lengkap'), { target: { value: 'Teman Sinta' } });
    expect(screen.getByLabelText('Nama lengkap')).toHaveValue('Teman Sinta');
  });
});
