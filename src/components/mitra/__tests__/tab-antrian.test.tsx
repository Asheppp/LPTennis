import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TabAntrian } from '@/components/mitra/tab-antrian';
import type { AntrianItem, TeksWa } from '@/lib/mitra/data';

const refresh = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('@/app/mitra/actions', () => ({
  konfirmasiBookingAction: vi.fn(async () => ({
    ok: true,
    batas: '2026-12-12T10:00:00.000Z',
  })),
  konfirmasiTunaiAction: vi.fn(async () => ({
    ok: true,
    batas: '2026-12-12T12:30:00.000Z',
  })),
  perpanjangAction: vi.fn(async () => ({
    ok: true,
    batas: '2026-12-12T10:30:00.000Z',
  })),
  tandaiLunasAction: vi.fn(async () => ({
    ok: true,
    aksesToken: 'tok-lunas-123',
    emailETiket: null,
  })),
  tolakBookingAction: vi.fn(async () => ({ ok: true })),
}));

const ITEM: AntrianItem = {
  kode: 'LPT-7K3Q9',
  pemesanNama: 'Raka Pratama',
  noWa: '6281234567890',
  courtNama: 'Lapangan 1',
  tanggal: '2026-12-12',
  jamMulai: 19,
  durasiJam: 2,
  total: 300000,
  status: 'menunggu_konfirmasi',
  ditahanSampai: '2026-12-12T09:00:00.000Z',
  waDibukaPada: null,
  dibuatPada: '2026-12-12T08:00:00.000Z',
  bayarDiTempat: false,
  venueNama: 'OnoSant Tennis Court',
  venueSlug: 'onosant-tennis-court',
};

const TEKS_WA: TeksWa = {
  waAdmin: '6281111111111',
  instruksiBayar: 'QRIS LP Tennis',
  templateKonfirmasi: 'Konfirmasi {kode}',
  templateBayar: 'Bayar {kode} sebelum {batas_bayar}',
  templateTunai: 'Tunai {kode}',
  templateLunas: 'Lunas {kode}, e-tiket: {link_tiket}',
  templateTolak: 'Maaf {kode} ditolak. Alasan: {alasan}',
  templateBatal: 'Batal {kode}',
  templatePengingat: 'Pengingat {kode}',
  batasKonfirmasiMenit: 60,
  batasBayarMenit: 180,
  batasBayarSebelumMainMenit: 120,
};

afterEach(() => {
  cleanup();
  refresh.mockReset();
});

describe('TabAntrian banner WhatsApp', () => {
  it('menampilkan banner WA dengan link e-tiket setelah Tandai lunas meski item keluar dari daftar', async () => {
    const { rerender } = render(
      <TabAntrian
        venue={null}
        antrian={[ITEM]}
        teksWa={TEKS_WA}
        origin="https://lptennis.example"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Tandai lunas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan pembayaran' }));

    await waitFor(() => {
      expect(screen.getByTestId('banner-wa-siap')).toBeInTheDocument();
    });

    // Simulasi router.refresh() mengosongkan antrian: banner WA tetap tampil.
    rerender(
      <TabAntrian venue={null} antrian={[]} teksWa={TEKS_WA} origin="https://lptennis.example" />,
    );

    const link = screen.getByRole('link', { name: 'Buka WhatsApp (kirim e-tiket)' });
    const href = link.getAttribute('href') ?? '';
    expect(href).toContain('https://wa.me/6281234567890');
    expect(decodeURIComponent(href)).toContain('https://lptennis.example/tiket/LPT-7K3Q9?t=tok-lunas-123');
  });

  it('meneruskan alasan penolakan yang diketik admin ke pesan WhatsApp', async () => {
    render(
      <TabAntrian
        venue={null}
        antrian={[ITEM]}
        teksWa={TEKS_WA}
        origin="https://lptennis.example"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Tolak' }));
    fireEvent.change(screen.getByLabelText('Alasan'), {
      target: { value: 'Lapangan sedang pengecatan ulang' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tolak booking' }));

    await waitFor(() => {
      expect(screen.getByTestId('banner-wa-siap')).toBeInTheDocument();
    });

    const link = screen.getByRole('link', { name: 'Buka WhatsApp (info penolakan)' });
    expect(decodeURIComponent(link.getAttribute('href') ?? '')).toContain(
      'Alasan: Lapangan sedang pengecatan ulang',
    );
  });
});
