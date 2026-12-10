import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TiketWa } from '@/components/booking/tiket-wa';
import type { BookingPublik } from '@/lib/booking-wa';

const unduhTiketPngMock = vi.fn<(booking: BookingPublik) => Promise<void>>(async () => {});

vi.mock('@/app/booking/actions', () => ({
  bukaWaAction: vi.fn(),
  statusBookingAction: vi.fn(),
}));

vi.mock('@/components/booking/qr-image', () => ({
  QrImage: ({ alt }: { alt: string }) => <div data-testid="qr-mock" aria-label={alt} />,
}));

vi.mock('@/lib/tiket-png', async (importOriginal) => {
  const asli = await importOriginal<typeof import('@/lib/tiket-png')>();
  return {
    ...asli,
    unduhTiketPng: (...args: Parameters<typeof asli.unduhTiketPng>) => unduhTiketPngMock(...args),
  };
});

const BOOKING: BookingPublik = {
  kode: 'LPT-MMXNM',
  aksesToken: 'tok-abc',
  status: 'lunas',
  tanggal: '2026-12-11',
  jamMulai: 11,
  durasiJam: 2,
  total: 210000,
  ditahanSampai: null,
  bayarDiTempat: false,
  waDibukaPada: '2026-12-10T10:00:00.000Z',
  dibuatPada: '2026-12-10T09:55:00.000Z',
  checkInPada: null,
  alasanBatal: null,
  venue: {
    nama: 'OnoSant Tennis Court',
    slug: 'onosant-tennis-court',
    alamat: 'Jl. Unta Raya No.12, Pandean Lamper',
    kecamatan: 'Gayamsari',
    aturan: [
      'Wajib memakai sepatu tenis dengan sol yang tidak meninggalkan bekas.',
      'Dilarang membawa makanan dan minuman berwarna ke area lapangan.',
    ],
  },
  lapangan: {
    nama: 'Lapangan 1 · Hard Court Indoor',
    permukaan: 'hard',
    indoor: true,
  },
  tambahan: [],
  pemesan: { nama: 'Ihsan', noWaSamaran: '0812••••5678' },
  waTujuan: '6281111111111',
  templateKonfirmasi: null,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('TiketWa', () => {
  it('menampilkan kode booking, aturan venue, dan tombol Unduh PNG serta Cetak / Simpan PDF', () => {
    render(<TiketWa booking={BOOKING} />);

    expect(screen.getByTestId('kode-tiket')).toHaveTextContent('LPT-MMXNM');
    expect(screen.getByLabelText('Kode QR e-tiket LPT-MMXNM')).toBeInTheDocument();
    expect(
      screen.getByText('Dilarang membawa makanan dan minuman berwarna ke area lapangan.'),
    ).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Unduh PNG' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cetak / Simpan PDF' })).toBeInTheDocument();
  });

  it('memanggil window.print saat klik Cetak / Simpan PDF', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<TiketWa booking={BOOKING} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cetak / Simpan PDF' }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    printSpy.mockRestore();
  });

  it('memanggil unduhTiketPng saat klik Unduh PNG', async () => {
    render(<TiketWa booking={BOOKING} />);

    fireEvent.click(screen.getByRole('button', { name: 'Unduh PNG' }));
    await waitFor(() => {
      expect(unduhTiketPngMock).toHaveBeenCalledTimes(1);
      expect(unduhTiketPngMock).toHaveBeenCalledWith(BOOKING);
    });
  });
});
