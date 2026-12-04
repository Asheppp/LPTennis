import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LpLogo } from '@/components/brand/lp-logo';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { SlotButton } from '@/components/ui/slot-button';

describe('Komponen dasar LP Tennis', () => {
  it('menampilkan wordmark LP Tennis pada komponen logo', () => {
    render(<LpLogo tone="dark" size="header" />);
    expect(screen.getByText('LP')).toBeInTheDocument();
    expect(screen.getByText('Tennis')).toBeInTheDocument();
  });

  it('menjamin target sentuh minimal 44 px pada Button dan Chip', () => {
    render(
      <div>
        <Button>Cari Lapangan</Button>
        <Chip active>Banyumanik</Chip>
      </div>,
    );

    const btn = screen.getByRole('button', { name: 'Cari Lapangan' });
    const chip = screen.getByRole('button', { name: 'Banyumanik' });

    expect(btn.className).toContain('min-h-[44px]');
    expect(chip.className).toContain('min-h-[44px]');
    expect(chip).toHaveAttribute('aria-pressed', 'true');
  });

  it('menampilkan status SlotButton dengan benar dan menonaktifkan slot terisi', () => {
    render(
      <div>
        <SlotButton hour={19} price={150000} status="selected" />
        <SlotButton hour={20} price={150000} status="booked" />
      </div>,
    );

    const selectedSlot = screen.getByRole('button', {
      name: /Jam 19\.00, Rp 150\.000, Dipilih/i,
    });
    const bookedSlot = screen.getByRole('button', {
      name: /Jam 20\.00, Rp 150\.000, Terisi/i,
    });

    expect(selectedSlot).toHaveAttribute('aria-pressed', 'true');
    expect(bookedSlot).toBeDisabled();
    expect(bookedSlot.className).toContain('line-through');
  });
});
