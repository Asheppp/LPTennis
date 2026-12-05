'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { LpLogo } from '@/components/brand/lp-logo';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn, formatJam, formatRupiah } from '@/lib/format';
import {
  CourtsAndPricingTab,
  PaymentsAndPayoutsTab,
  VenueProfileAndPhotosTab,
} from './mitra-management-tabs';
import { BlockSlotModal, WalkInModal } from './mitra-modals';
import type { getMitraDashboardData, ScheduleCellStatus } from '@/lib/mitra';

type DashboardPayload = Awaited<ReturnType<typeof getMitraDashboardData>>;

type MitraTabId = 'jadwal' | 'booking' | 'lapangan' | 'pembayaran' | 'profil' | 'laporan';

const SIDEBAR_TABS: Array<{ id: MitraTabId; label: string }> = [
  { id: 'jadwal', label: 'Jadwal hari ini' },
  { id: 'booking', label: 'Semua booking' },
  { id: 'lapangan', label: 'Lapangan & harga' },
  { id: 'pembayaran', label: 'Pembayaran & pencairan' },
  { id: 'profil', label: 'Profil venue & foto' },
  { id: 'laporan', label: 'Laporan' },
];

const CELL_STYLE_MAP: Record<ScheduleCellStatus, string> = {
  paid: 'bg-status-paid text-surface border-status-paid',
  wait: 'bg-status-wait text-ink border-status-wait',
  member: 'bg-status-member text-surface border-status-member',
  blocked: 'bg-status-blocked text-surface border-status-blocked',
  empty: 'bg-status-empty text-ink border-border hover:border-navy-600',
};

const CELL_STATUS_LABEL: Record<ScheduleCellStatus, string> = {
  paid: 'Lunas',
  wait: 'Menunggu',
  member: 'Rutin',
  blocked: 'Diblokir',
  empty: 'Kosong',
};

export function MitraDashboardShell({
  data,
  userName,
}: {
  data: DashboardPayload;
  userName: string;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<MitraTabId>('jadwal');
  const [walkInPreset, setWalkInPreset] = useState<{ courtId?: string; hour?: number } | null>(
    null,
  );
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [qrInput, setQrInput] = useState('');
  const [checkInMsg, setCheckInMsg] = useState<string | null>(null);
  const [checkInLoading, setCheckInLoading] = useState(false);

  const venue = data.activeVenue;

  if (!venue) {
    return (
      <div className="lp-container py-12">
        <Card className="p-8 text-center">
          <h1 className="font-display text-ink text-[24px] font-bold">
            Belum ada venue terhubung ke akun mitra ini
          </h1>
          <p className="text-muted mt-2 text-[15px]">
            Hubungi Admin LP Tennis untuk menautkan venue kamu ke akun ini.
          </p>
        </Card>
      </div>
    );
  }

  function switchVenueOrDate(nextVenueId: string, nextDate: string) {
    const params = new URLSearchParams({
      venueId: nextVenueId,
      tanggal: nextDate,
    });
    router.push(`/mitra?${params.toString()}`);
  }

  async function handleCheckIn(codeOrQr: string) {
    if (!venue) return;
    setCheckInLoading(true);
    setCheckInMsg(null);
    try {
      const res = await fetch('/api/mitra/check-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ venueId: venue.id, codeOrQr }),
      });
      const resData = (await res.json()) as { error?: string; booking?: { kode: string } };
      if (!res.ok) {
        setCheckInMsg(resData.error ?? 'Gagal check-in.');
      } else {
        setCheckInMsg(`Check-in berhasil untuk kode ${resData.booking?.kode}.`);
        setQrInput('');
        router.refresh();
      }
    } catch {
      setCheckInMsg('Gagal menghubungi server.');
    } finally {
      setCheckInLoading(false);
    }
  }

  async function handleQrSubmit(e: FormEvent) {
    e.preventDefault();
    if (!qrInput.trim()) return;
    await handleCheckIn(qrInput.trim());
  }

  async function handleUnblock(blockId: string) {
    await fetch(`/api/mitra/blocks?id=${encodeURIComponent(blockId)}`, { method: 'DELETE' });
    router.refresh();
  }

  const activeCourts = venue.courts.filter((c) => c.aktif);

  return (
    <div className="bg-bg flex min-h-dvh flex-col lg:flex-row">
      {/* Sidebar (di HP turun ke bawah konten sesuai DESIGN.md §7) */}
      <aside className="dark-surface bg-navy-900 text-surface order-2 flex w-full shrink-0 flex-col justify-between p-5 lg:order-1 lg:w-64">
        <div>
          <Link href="/" className="inline-flex min-h-[44px] items-center">
            <LpLogo tone="dark" size="dashboard" />
          </Link>

          <div className="mt-6">
            <label
              htmlFor="mitra-venue-select"
              className="text-muted-dark block text-[12px] font-semibold tracking-wide uppercase"
            >
              Venue dikelola
            </label>
            <select
              id="mitra-venue-select"
              value={venue.id}
              onChange={(e) => switchVenueOrDate(e.target.value, data.selectedDate)}
              className="rounded-control border-navy-600 bg-navy-700 text-surface mt-1.5 min-h-[44px] w-full border px-3 text-[14px] font-semibold"
            >
              {data.ownedVenues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.nama} ({v.kecamatan})
                </option>
              ))}
            </select>
          </div>

          <nav aria-label="Menu dashboard mitra" className="mt-6 flex flex-col gap-1">
            {SIDEBAR_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-control duration-fast flex min-h-[44px] w-full cursor-pointer items-center px-3.5 text-left text-[14px] font-semibold transition-colors',
                    active
                      ? 'text-navy-900 bg-sky-300 font-bold'
                      : 'text-muted-dark hover:bg-navy-700 hover:text-surface',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-navy-600 mt-8 border-t pt-4">
          <p className="text-surface text-[13px] font-semibold">{userName}</p>
          <p className="text-muted-dark text-[12px]">Mitra Pengelola</p>
          <div className="mt-3 flex gap-2">
            <Link
              href={`/venue/${venue.slug}`}
              className="rounded-control border-navy-600 text-muted-dark hover:bg-navy-700 hover:text-surface inline-flex min-h-[44px] flex-1 items-center justify-center border px-3 text-[13px] font-semibold"
            >
              Lihat Halaman
            </Link>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: '/' })}
              className="rounded-control border-navy-600 text-muted-dark hover:bg-navy-700 hover:text-surface inline-flex min-h-[44px] cursor-pointer items-center justify-center border px-3 text-[13px] font-semibold"
            >
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Konten utama */}
      <main id="main-content" className="order-1 min-w-0 flex-1 p-4 sm:p-6 lg:order-2 lg:p-8">
        {/* Header Dashboard (DESIGN.md §6.3 #2) */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-semibold text-blue-600">
              Dashboard Mitra · {venue.kecamatan}
            </p>
            <h1 className="font-display text-ink mt-1 text-[28px] font-extrabold sm:text-[32px]">
              {venue.nama}
            </h1>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <div className="w-44">
              <Input
                name="mitra-date"
                label="Tanggal jadwal"
                type="date"
                value={data.selectedDate}
                onChange={(e) => switchVenueOrDate(venue.id, e.target.value)}
              />
            </div>
            <Button type="button" variant="secondary" onClick={() => setBlockModalOpen(true)}>
              Blokir slot
            </Button>
            <Button type="button" variant="primary" onClick={() => setWalkInPreset({})}>
              + Booking walk-in
            </Button>
          </div>
        </div>

        {/* 4 KPI (DESIGN.md §6.3 #3) */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Card size="sm" className="p-4">
            <p className="text-muted text-[13px] font-medium">Booking tanggal ini</p>
            <p className="font-display text-ink mt-1 text-[28px] font-extrabold">
              {venue.kpis.bookingsCount}
            </p>
          </Card>
          <Card size="sm" className="p-4">
            <p className="text-muted text-[13px] font-medium">Okupansi jam</p>
            <p className="font-display text-ink mt-1 text-[28px] font-extrabold">
              {venue.kpis.occupancyPercent}%
            </p>
          </Card>
          <Card size="sm" className="p-4">
            <p className="text-muted text-[13px] font-medium">Pendapatan lunas</p>
            <p className="font-display text-ink mt-1 text-[28px] font-extrabold">
              {formatRupiah(venue.kpis.revenueDay)}
            </p>
          </Card>
          <Card size="sm" className="p-4">
            <p className="text-muted text-[13px] font-medium">Menunggu pembayaran</p>
            <p className="font-display text-ink mt-1 text-[28px] font-extrabold">
              {venue.kpis.waitingCount}
            </p>
          </Card>
        </div>

        <div className="mt-6">
          {activeTab === 'jadwal' ? (
            <div className="space-y-6">
              {/* Papan jadwal lapangan × jam (M-01) */}
              <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-ink text-[20px] font-bold">
                      Papan Jadwal ({data.selectedDate})
                    </h2>
                    <p className="text-muted text-[13px]">
                      Klik sel kosong untuk tambah walk-in, atau klik sel diblokir untuk membuka
                      blokir.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[12px] font-semibold">
                    <span className="rounded-pill border-border inline-flex items-center gap-1.5 border px-2.5 py-1">
                      <span className="bg-status-paid h-3 w-3 rounded-xs" /> Lunas
                    </span>
                    <span className="rounded-pill border-border inline-flex items-center gap-1.5 border px-2.5 py-1">
                      <span className="bg-status-wait h-3 w-3 rounded-xs" /> Menunggu bayar
                    </span>
                    <span className="rounded-pill border-border inline-flex items-center gap-1.5 border px-2.5 py-1">
                      <span className="bg-status-member h-3 w-3 rounded-xs" /> Booking rutin
                    </span>
                    <span className="rounded-pill border-border inline-flex items-center gap-1.5 border px-2.5 py-1">
                      <span className="bg-status-blocked h-3 w-3 rounded-xs" /> Diblokir
                    </span>
                    <span className="rounded-pill border-border inline-flex items-center gap-1.5 border px-2.5 py-1">
                      <span className="bg-status-empty h-3 w-3 rounded-xs" /> Kosong
                    </span>
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto pb-2">
                  <table className="w-full min-w-[880px] border-collapse text-left text-[12px]">
                    <thead>
                      <tr>
                        <th className="bg-surface text-ink sticky left-0 z-10 py-2 pr-3 font-bold">
                          Lapangan
                        </th>
                        {venue.hours.map((h) => (
                          <th key={h} className="text-muted px-1 py-2 text-center font-semibold">
                            {formatJam(h)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {venue.scheduleRows.map((row) => (
                        <tr key={row.courtId}>
                          <td className="bg-surface text-ink sticky left-0 z-10 py-2.5 pr-3 font-semibold whitespace-nowrap">
                            {row.courtName}
                          </td>
                          {row.cells.map((cell) => (
                            <td key={cell.hour} className="p-1">
                              {cell.status === 'empty' ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setWalkInPreset({ courtId: row.courtId, hour: cell.hour })
                                  }
                                  title={`Walk-in ${row.courtName} jam ${formatJam(cell.hour)}`}
                                  className={cn(
                                    'rounded-control flex min-h-[44px] w-full min-w-[60px] cursor-pointer flex-col items-center justify-center border px-1.5 py-1 font-semibold',
                                    CELL_STYLE_MAP[cell.status],
                                  )}
                                >
                                  <span>{CELL_STATUS_LABEL[cell.status]}</span>
                                </button>
                              ) : cell.status === 'blocked' && cell.blockId ? (
                                <button
                                  type="button"
                                  onClick={() => handleUnblock(cell.blockId!)}
                                  title={`Klik untuk hapus blokir: ${cell.blockReason}`}
                                  className={cn(
                                    'rounded-control flex min-h-[44px] w-full min-w-[60px] cursor-pointer flex-col items-center justify-center border px-1.5 py-1 font-semibold',
                                    CELL_STYLE_MAP[cell.status],
                                  )}
                                >
                                  <span>Diblokir</span>
                                </button>
                              ) : (
                                <div
                                  title={`${cell.bookingCode ?? ''} · ${cell.customerName ?? ''}`}
                                  className={cn(
                                    'rounded-control flex min-h-[44px] w-full min-w-[60px] flex-col items-center justify-center border px-1.5 py-1 text-center font-semibold',
                                    CELL_STYLE_MAP[cell.status],
                                  )}
                                >
                                  <span className="max-w-[72px] truncate">
                                    {cell.customerName ?? CELL_STATUS_LABEL[cell.status]}
                                  </span>
                                </div>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Check-in berikutnya & scan QR (M-05) */}
              <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-ink text-[20px] font-bold">
                      Check-in Pemain (Scan QR / Kode)
                    </h2>
                    <p className="text-muted text-[13px]">
                      Tempel hasil scan QR e-tiket atau ketik kode booking, lalu klik Check-in.
                    </p>
                  </div>

                  <form onSubmit={handleQrSubmit} className="flex flex-wrap items-end gap-2">
                    <div className="w-64">
                      <Input
                        name="checkin-qr"
                        label="Kode booking / QR"
                        value={qrInput}
                        onChange={(e) => setQrInput(e.target.value)}
                        placeholder="LP-261205-XXXX"
                      />
                    </div>
                    <Button type="submit" variant="primary" disabled={checkInLoading}>
                      {checkInLoading ? 'Memproses...' : 'Check-in'}
                    </Button>
                  </form>
                </div>

                {checkInMsg ? (
                  <p className="rounded-control border-border text-navy-900 mt-3 border bg-sky-100 px-3 py-2 text-[13px] font-medium">
                    {checkInMsg}
                  </p>
                ) : null}

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-[14px]">
                    <thead>
                      <tr className="border-border text-muted border-b text-[12px] uppercase">
                        <th className="py-2.5 pr-4">Kode</th>
                        <th className="py-2.5 pr-4">Pemain</th>
                        <th className="py-2.5 pr-4">Lapangan &amp; Jam</th>
                        <th className="py-2.5 pr-4">Sumber</th>
                        <th className="py-2.5">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {venue.checkins.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-muted py-4">
                            Belum ada booking lunas untuk tanggal {data.selectedDate}.
                          </td>
                        </tr>
                      ) : (
                        venue.checkins.map((item) => (
                          <tr key={item.id}>
                            <td className="text-ink py-3 pr-4 font-mono text-[13px] font-bold">
                              {item.kode}
                            </td>
                            <td className="py-3 pr-4">
                              <p className="text-ink font-semibold">{item.pemesanNama}</p>
                              <p className="text-muted text-[12px]">{item.pemesanNoWa}</p>
                            </td>
                            <td className="text-muted py-3 pr-4">
                              {item.courtName} · {item.hours.map(formatJam).join(', ')} WIB
                            </td>
                            <td className="text-muted py-3 pr-4 text-[12px] font-semibold uppercase">
                              {item.sumber === 'walk_in' ? 'Walk-in' : 'Online'}
                            </td>
                            <td className="py-3">
                              {item.checkedInAt ? (
                                <span className="rounded-pill bg-success-bg text-success px-3 py-1 text-[12px] font-bold">
                                  Sudah Check-in
                                </span>
                              ) : (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  onClick={() => handleCheckIn(item.kode)}
                                >
                                  Check-in
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          ) : null}

          {activeTab === 'booking' ? (
            <Card className="p-5 sm:p-6">
              <h2 className="font-display text-ink text-[20px] font-bold">Semua Booking Terbaru</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-[14px]">
                  <thead>
                    <tr className="border-border text-muted border-b text-[12px] uppercase">
                      <th className="py-2.5 pr-4">Kode</th>
                      <th className="py-2.5 pr-4">Tanggal</th>
                      <th className="py-2.5 pr-4">Lapangan &amp; Jam</th>
                      <th className="py-2.5 pr-4">Pemesan</th>
                      <th className="py-2.5 pr-4">Sumber</th>
                      <th className="py-2.5 pr-4">Total</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {venue.recentBookings.map((b) => (
                      <tr key={b.id}>
                        <td className="text-ink py-3 pr-4 font-mono text-[13px] font-bold">
                          {b.kode}
                        </td>
                        <td className="text-muted py-3 pr-4">{b.tanggal}</td>
                        <td className="text-ink py-3 pr-4">
                          {b.courtName} ({b.hours.map(formatJam).join(', ')})
                        </td>
                        <td className="text-ink py-3 pr-4">{b.pemesanNama}</td>
                        <td className="text-muted py-3 pr-4 text-[12px] uppercase">{b.sumber}</td>
                        <td className="text-ink py-3 pr-4 font-bold">{formatRupiah(b.total)}</td>
                        <td className="text-ink py-3 text-[12px] font-semibold uppercase">
                          {b.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}

          {activeTab === 'lapangan' ? (
            <CourtsAndPricingTab
              venueId={venue.id}
              courts={venue.courts}
              onSaved={() => router.refresh()}
            />
          ) : null}

          {activeTab === 'pembayaran' ? (
            <PaymentsAndPayoutsTab
              venueId={venue.id}
              komisiPersen={venue.komisiPersen}
              recentBookings={venue.recentBookings}
              payouts={venue.payouts}
              onRequested={() => router.refresh()}
            />
          ) : null}

          {activeTab === 'profil' ? (
            <VenueProfileAndPhotosTab
              venue={venue}
              allFacilities={data.allFacilities}
              onSaved={() => router.refresh()}
            />
          ) : null}

          {activeTab === 'laporan' ? (
            <Card className="p-6">
              <h2 className="font-display text-ink text-[20px] font-bold">Ringkasan Laporan</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="rounded-card-sm border-border bg-bg border p-4">
                  <p className="text-muted text-[13px]">Total booking tercatat</p>
                  <p className="font-display text-ink mt-1 text-[24px] font-extrabold">
                    {venue.recentBookings.length}
                  </p>
                </div>
                <div className="rounded-card-sm border-border bg-bg border p-4">
                  <p className="text-muted text-[13px]">Booking online vs walk-in</p>
                  <p className="font-display text-ink mt-1 text-[24px] font-extrabold">
                    {venue.recentBookings.filter((b) => b.sumber === 'online').length} /{' '}
                    {venue.recentBookings.filter((b) => b.sumber === 'walk_in').length}
                  </p>
                </div>
                <div className="rounded-card-sm border-border bg-bg border p-4">
                  <p className="text-muted text-[13px]">Total transaksi lunas</p>
                  <p className="font-display text-ink mt-1 text-[24px] font-extrabold">
                    {formatRupiah(
                      venue.recentBookings
                        .filter((b) => b.status === 'lunas' || b.status === 'selesai')
                        .reduce((s, b) => s + b.total, 0),
                    )}
                  </p>
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </main>

      {walkInPreset !== null ? (
        <WalkInModal
          venueId={venue.id}
          selectedDate={data.selectedDate}
          courts={activeCourts.map((c) => ({ id: c.id, nama: c.nama }))}
          hours={venue.hours}
          initialCourtId={walkInPreset.courtId}
          initialHour={walkInPreset.hour}
          onClose={() => setWalkInPreset(null)}
          onSuccess={() => {
            setWalkInPreset(null);
            router.refresh();
          }}
        />
      ) : null}

      {blockModalOpen ? (
        <BlockSlotModal
          venueId={venue.id}
          selectedDate={data.selectedDate}
          courts={activeCourts.map((c) => ({ id: c.id, nama: c.nama }))}
          hours={venue.hours}
          onClose={() => setBlockModalOpen(false)}
          onSuccess={() => {
            setBlockModalOpen(false);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
