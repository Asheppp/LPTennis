'use client';

import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LpLogo } from '@/components/brand/lp-logo';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { runAction, showToast } from '@/components/ui/toast';
import { FACILITIES } from '@/data/facilities';
import { cn, formatJam, formatRupiah } from '@/lib/format';
import { venueHref } from '@/lib/store';
import { logout, type PublicUser } from '@/lib/store/auth';
import { bookingStatusLabel, paymentMethodLabel } from '@/lib/store/booking';
import { useClientNow, useDemoState } from '@/lib/store/hooks';
import {
  checkInBooking,
  getMitraDashboard,
  getOwnedVenues,
  markBookingPaid,
  removeBlock,
  type MitraBookingRow,
  type ScheduleCell,
  type ScheduleCellStatus,
} from '@/lib/store/mitra';
import { formatWibDateLabel, getWibTodayString } from '@/lib/timezone';
import {
  CourtsAndPricingTab,
  PaymentsAndPayoutsTab,
  VenueProfileAndPhotosTab,
} from './mitra-management-tabs';
import { BlockSlotModal, WalkInModal } from './mitra-modals';
import { errorMessage } from '@/lib/store/errors';

type MitraTabId = 'jadwal' | 'booking' | 'lapangan' | 'pembayaran' | 'profil' | 'laporan';

const SIDEBAR_TABS: Array<{ id: MitraTabId; label: string }> = [
  { id: 'jadwal', label: 'Jadwal & check-in' },
  { id: 'booking', label: 'Semua booking' },
  { id: 'lapangan', label: 'Lapangan & harga' },
  { id: 'pembayaran', label: 'Pembayaran & pencairan' },
  { id: 'profil', label: 'Profil venue & foto' },
  { id: 'laporan', label: 'Laporan' },
];

const CELL_STYLE: Record<ScheduleCellStatus, string> = {
  paid: 'bg-status-paid text-surface border-status-paid',
  wait: 'bg-status-wait text-ink border-status-wait',
  // Teks gelap: putih di atas ungu member hanya 3,6:1 (di bawah AA).
  member: 'bg-status-member text-ink border-status-member',
  blocked: 'bg-status-blocked text-surface border-status-blocked',
  demo: 'bg-slot-booked text-muted border-border',
  past: 'bg-bg text-muted border-border border-dashed',
  empty: 'bg-status-empty text-ink border-border hover:border-navy-600',
};

const CELL_LABEL: Record<ScheduleCellStatus, string> = {
  paid: 'Lunas',
  wait: 'Menunggu',
  member: 'Rutin',
  blocked: 'Diblokir',
  demo: 'Terisi',
  past: 'Lewat',
  empty: 'Kosong',
};

const LEGEND: Array<[ScheduleCellStatus, string, string]> = [
  ['paid', 'bg-status-paid', 'Lunas'],
  ['wait', 'bg-status-wait', 'Menunggu bayar'],
  ['member', 'bg-status-member', 'Booking rutin'],
  ['blocked', 'bg-status-blocked', 'Diblokir'],
  ['demo', 'bg-slot-booked', 'Terisi (contoh, di luar aplikasi)'],
  ['empty', 'bg-status-empty', 'Kosong'],
];

function statusChip(row: MitraBookingRow): string {
  if (row.status === 'batal') return 'bg-danger-bg text-danger';
  if (row.status === 'menunggu_bayar' || row.status === 'dikunci') return 'bg-slot-prime text-ink';
  return 'bg-sky-100 text-navy-900';
}

export function MitraDashboardShell({ user }: { user: PublicUser }) {
  const router = useRouter();
  const state = useDemoState();
  const now = useClientNow();
  const ownedVenues = useMemo(() => getOwnedVenues(state, user.id), [state, user.id]);

  const [activeTab, setActiveTab] = useState<MitraTabId>('jadwal');
  const [venueId, setVenueId] = useState<string | null>(null);
  const [tanggal, setTanggal] = useState<string | null>(null);
  const [walkInPreset, setWalkInPreset] = useState<{ courtId?: string; hour?: number } | null>(
    null,
  );
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [qrInput, setQrInput] = useState('');
  const [checkInError, setCheckInError] = useState<string | null>(null);

  const venue = ownedVenues.find((v) => v.id === venueId) ?? ownedVenues[0] ?? null;

  const dashboard = useMemo(() => {
    if (!venue || !now) return null;
    const todayStr = getWibTodayString(now);
    const selected = tanggal && tanggal >= todayStr ? tanggal : todayStr;
    return getMitraDashboard(state, venue, selected, now);
  }, [state, venue, tanggal, now]);

  function handleLogout() {
    logout();
    router.push('/');
  }

  if (!venue) {
    return (
      <main id="main-content" className="lp-container flex-1 py-12">
        <Card className="mx-auto max-w-lg p-8 text-center">
          <h1 className="font-display text-ink text-[24px] font-bold">
            Belum ada venue terhubung ke akun ini
          </h1>
          <p className="text-muted mt-2 text-[15px]">
            Hubungi Admin LP Tennis untuk menautkan venue kamu ke akun ini.
          </p>
          <div className="mt-5 flex justify-center">
            <Button type="button" variant="secondary" onClick={handleLogout}>
              Keluar
            </Button>
          </div>
        </Card>
      </main>
    );
  }

  function doCheckIn(code: string) {
    setCheckInError(null);
    try {
      const booking = checkInBooking(user.id, venue!.id, code);
      showToast(`Check-in berhasil: ${booking.pemesanNama} (${booking.kode}).`, 'success');
      setQrInput('');
    } catch (err) {
      setCheckInError(errorMessage(err, 'Gagal check-in.'));
    }
  }

  function handleQrSubmit(e: FormEvent) {
    e.preventDefault();
    if (qrInput.trim()) doCheckIn(qrInput);
  }

  function handleCellClick(courtId: string, cell: ScheduleCell) {
    if (cell.status === 'empty') setWalkInPreset({ courtId, hour: cell.hour });
    if (cell.status === 'blocked' && cell.blockId) {
      const blockId = cell.blockId;
      runAction(
        () => removeBlock(user.id, blockId),
        'Blokir dibuka. Slot kembali bisa dipesan pemain.',
      );
    }
  }

  return (
    <div className="bg-bg flex min-h-dvh flex-col lg:flex-row">
      <aside className="dark-surface bg-navy-900 text-surface order-2 flex w-full shrink-0 flex-col justify-between p-5 lg:order-1 lg:min-h-dvh lg:w-64">
        <div>
          <Link href="/" className="inline-flex min-h-[44px] items-center">
            <LpLogo tone="dark" size="dashboard" />
          </Link>

          {ownedVenues.length > 1 ? (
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
                onChange={(e) => setVenueId(e.target.value)}
                className="rounded-control border-navy-600 bg-navy-700 text-surface mt-1.5 min-h-[44px] w-full border px-3 text-[14px] font-semibold"
              >
                {ownedVenues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nama}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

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
          <p className="text-surface text-[13px] font-semibold">{user.nama}</p>
          <p className="text-muted-dark text-[12px]">Mitra pengelola · akun demo</p>
          <div className="mt-3 flex gap-2">
            <Link
              href={venueHref(venue.slug)}
              className="rounded-control border-navy-600 text-muted-dark hover:bg-navy-700 hover:text-surface inline-flex min-h-[44px] flex-1 items-center justify-center border px-3 text-[13px] font-semibold"
            >
              Lihat halaman venue
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-control border-navy-600 text-muted-dark hover:bg-navy-700 hover:text-surface inline-flex min-h-[44px] cursor-pointer items-center justify-center border px-3 text-[13px] font-semibold"
            >
              Keluar
            </button>
          </div>
        </div>
      </aside>

      <main id="main-content" className="order-1 min-w-0 flex-1 p-4 sm:p-6 lg:order-2 lg:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-blue-600">
              Dashboard Mitra · {venue.kecamatan}
            </p>
            <h1 className="font-display text-ink mt-1 text-[26px] font-extrabold sm:text-[32px]">
              {venue.nama}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button type="button" variant="secondary" onClick={() => setBlockModalOpen(true)}>
              Blokir slot
            </Button>
            <Button type="button" variant="primary" onClick={() => setWalkInPreset({})}>
              + Booking walk-in
            </Button>
          </div>
        </div>

        {!dashboard ? (
          <div
            className="rounded-card-lg bg-slot-booked mt-6 h-96 animate-pulse"
            aria-busy="true"
          />
        ) : (
          <>
            <div
              className="mt-5 flex flex-wrap gap-2"
              role="group"
              aria-label="Tanggal jadwal (WIB)"
            >
              {dashboard.dates.map((d) => {
                const label = formatWibDateLabel(d, dashboard.todayStr);
                return (
                  <Chip key={d} active={dashboard.tanggal === d} onClick={() => setTanggal(d)}>
                    {label.shortDay}, {label.shortDate}
                  </Chip>
                );
              })}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
              {[
                ['Booking tanggal ini', String(dashboard.kpis.bookingsCount)],
                ['Okupansi jam', `${dashboard.kpis.occupancyPercent}%`],
                ['Pendapatan lunas', formatRupiah(dashboard.kpis.revenueDay)],
                ['Menunggu pembayaran', String(dashboard.kpis.waitingCount)],
              ].map(([label, value]) => (
                <Card key={label} size="sm" className="p-4">
                  <p className="text-muted text-[13px] font-medium">{label}</p>
                  <p className="font-display text-ink mt-1 text-[22px] font-extrabold sm:text-[26px]">
                    {value}
                  </p>
                </Card>
              ))}
            </div>

            <div className="mt-6">
              {activeTab === 'jadwal' ? (
                <div className="space-y-6">
                  <Card className="p-4 sm:p-6">
                    <h2 className="font-display text-ink text-[20px] font-bold">
                      Papan jadwal · {formatWibDateLabel(dashboard.tanggal).fullLabel}
                    </h2>
                    <p className="text-muted text-[13px]">
                      Klik sel kosong untuk walk-in, klik sel diblokir untuk membuka blokir.
                      Perubahan langsung terlihat di halaman pemain.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-[12px] font-semibold">
                      {LEGEND.map(([key, color, label]) => (
                        <span
                          key={key}
                          className="rounded-pill border-border inline-flex items-center gap-1.5 border px-2.5 py-1"
                        >
                          <span className={cn('border-border h-3 w-3 rounded-xs border', color)} />
                          {label}
                        </span>
                      ))}
                    </div>

                    {/* Bisa difokus supaya tabel yang digeser menyamping tetap bisa dipakai lewat
                        keyboard, juga saat semua jam sudah lewat (tidak ada tombol di dalamnya). */}
                    <div
                      className="relative mt-4 overflow-x-auto pb-2"
                      tabIndex={0}
                      role="region"
                      aria-label="Papan jadwal lapangan, bisa digeser menyamping"
                    >
                      <table className="w-full border-collapse text-left text-[12px]">
                        <caption className="sr-only">
                          Jadwal lapangan per jam untuk {dashboard.tanggal}
                        </caption>
                        <thead>
                          <tr>
                            <th
                              scope="col"
                              className="bg-surface text-ink sticky left-0 z-10 py-2 pr-3 font-bold"
                            >
                              Lapangan
                            </th>
                            {dashboard.hours.map((h) => (
                              <th
                                key={h}
                                scope="col"
                                className="text-muted px-1 py-2 text-center font-semibold"
                              >
                                {formatJam(h)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-border divide-y">
                          {dashboard.rows.map((row) => (
                            <tr key={row.courtId}>
                              <th
                                scope="row"
                                className="bg-surface text-ink sticky left-0 z-10 py-2.5 pr-3 font-semibold whitespace-nowrap"
                              >
                                {row.courtNama}
                              </th>
                              {row.cells.map((cell) => {
                                const label = cell.customerName ?? CELL_LABEL[cell.status];
                                const describe = `${row.courtNama} jam ${formatJam(cell.hour)}: ${CELL_LABEL[cell.status]}${cell.customerName ? `, ${cell.customerName} (${cell.bookingKode})` : ''}${cell.blockReason ? `, ${cell.blockReason}` : ''}`;
                                const clickable =
                                  cell.status === 'empty' || cell.status === 'blocked';
                                const className = cn(
                                  'rounded-control flex min-h-[44px] w-full min-w-[64px] flex-col items-center justify-center border px-1.5 py-1 text-center font-semibold',
                                  CELL_STYLE[cell.status],
                                  clickable && 'cursor-pointer',
                                );
                                return (
                                  <td key={cell.hour} className="p-1">
                                    {clickable ? (
                                      <button
                                        type="button"
                                        onClick={() => handleCellClick(row.courtId, cell)}
                                        aria-label={`${describe}. ${cell.status === 'empty' ? 'Tambah walk-in' : 'Buka blokir'}`}
                                        title={describe}
                                        className={className}
                                      >
                                        {CELL_LABEL[cell.status]}
                                      </button>
                                    ) : (
                                      <div
                                        title={describe}
                                        aria-label={describe}
                                        className={className}
                                      >
                                        <span className="max-w-[76px] truncate">{label}</span>
                                      </div>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>

                  <Card className="p-4 sm:p-6">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <h2 className="font-display text-ink text-[20px] font-bold">
                          Check-in pemain
                        </h2>
                        <p className="text-muted text-[13px]">
                          Ketik kode booking atau tempel isi QR e-tiket. Check-in hanya untuk
                          booking hari ini.
                        </p>
                      </div>
                      <form onSubmit={handleQrSubmit} className="flex flex-wrap items-end gap-2">
                        <div className="w-full sm:w-64">
                          <Input
                            name="checkin-qr"
                            label="Kode booking / isi QR"
                            value={qrInput}
                            onChange={(e) => setQrInput(e.target.value)}
                            placeholder="LPT-XXXXX"
                          />
                        </div>
                        <Button type="submit" variant="primary">
                          Check-in
                        </Button>
                      </form>
                    </div>
                    {checkInError ? (
                      <p
                        role="alert"
                        className="rounded-control border-danger-border bg-danger-bg text-danger mt-3 border px-3 py-2 text-[13px] font-medium"
                      >
                        {checkInError}
                      </p>
                    ) : null}

                    <div className="relative mt-4 overflow-x-auto">
                      <table className="w-full min-w-[640px] text-left text-[14px]">
                        <thead>
                          <tr className="border-border text-muted border-b text-[12px] uppercase">
                            <th className="py-2.5 pr-4">Kode</th>
                            <th className="py-2.5 pr-4">Pemain</th>
                            <th className="py-2.5 pr-4">Lapangan &amp; jam</th>
                            <th className="py-2.5 pr-4">Sumber</th>
                            <th className="py-2.5">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-border divide-y">
                          {dashboard.dayBookings.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="text-muted py-4">
                                Belum ada booking untuk tanggal ini.
                              </td>
                            </tr>
                          ) : (
                            dashboard.dayBookings.map((item) => {
                              const isToday = item.tanggal === dashboard.todayStr;
                              return (
                                <tr key={item.kode}>
                                  <td className="text-ink py-3 pr-4 font-mono text-[13px] font-bold">
                                    {item.kode}
                                  </td>
                                  <td className="py-3 pr-4">
                                    <p className="text-ink font-semibold">{item.pemesanNama}</p>
                                    <p className="text-muted text-[12px]">{item.pemesanNoWa}</p>
                                  </td>
                                  <td className="text-muted py-3 pr-4">
                                    {item.courtNama} · {item.hours.map(formatJam).join(', ')}
                                  </td>
                                  <td className="text-muted py-3 pr-4 text-[12px] font-semibold">
                                    {item.sumber === 'walk_in' ? 'Walk-in' : 'Online'}
                                    {item.rutin ? ' · Rutin' : ''}
                                  </td>
                                  <td className="py-3">
                                    {item.checkedInAt ? (
                                      <span className="rounded-pill bg-success-bg text-success px-3 py-1 text-[12px] font-bold">
                                        Sudah check-in
                                      </span>
                                    ) : item.status === 'menunggu_bayar' ? (
                                      item.sumber === 'walk_in' ? (
                                        <Button
                                          type="button"
                                          variant="secondary"
                                          onClick={() =>
                                            runAction(
                                              () => markBookingPaid(user.id, item.kode),
                                              `${item.kode} ditandai lunas.`,
                                            )
                                          }
                                        >
                                          Tandai lunas
                                        </Button>
                                      ) : (
                                        <span className="text-muted text-[12px]">
                                          Menunggu pembayaran online
                                        </span>
                                      )
                                    ) : isToday ? (
                                      <Button
                                        type="button"
                                        variant="secondary"
                                        onClick={() => doCheckIn(item.kode)}
                                      >
                                        Check-in
                                      </Button>
                                    ) : (
                                      <span className="text-muted text-[12px]">
                                        Check-in di hari main
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              ) : null}

              {activeTab === 'booking' ? (
                <Card className="p-4 sm:p-6">
                  <h2 className="font-display text-ink text-[20px] font-bold">Semua booking</h2>
                  <div className="relative mt-4 overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-[14px]">
                      <thead>
                        <tr className="border-border text-muted border-b text-[12px] uppercase">
                          <th className="py-2.5 pr-4">Kode</th>
                          <th className="py-2.5 pr-4">Tanggal</th>
                          <th className="py-2.5 pr-4">Lapangan &amp; jam</th>
                          <th className="py-2.5 pr-4">Pemesan</th>
                          <th className="py-2.5 pr-4">Bayar</th>
                          <th className="py-2.5 pr-4">Total</th>
                          <th className="py-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-border divide-y">
                        {dashboard.allBookings.map((b) => (
                          <tr key={b.kode}>
                            <td className="text-ink py-3 pr-4 font-mono text-[13px] font-bold">
                              {b.kode}
                            </td>
                            <td className="text-muted py-3 pr-4 whitespace-nowrap">{b.tanggal}</td>
                            <td className="text-ink py-3 pr-4">
                              {b.courtNama} ({b.hours.map(formatJam).join(', ')})
                            </td>
                            <td className="text-ink py-3 pr-4">
                              {b.pemesanNama}
                              <span className="text-muted block text-[12px]">
                                {b.sumber === 'walk_in' ? 'Walk-in' : 'Online'}
                                {b.rutin ? ' · Rutin' : ''}
                              </span>
                            </td>
                            <td className="text-muted py-3 pr-4">
                              {paymentMethodLabel(b.metodeBayar)}
                            </td>
                            <td className="text-ink py-3 pr-4 font-bold">
                              {formatRupiah(b.total)}
                            </td>
                            <td className="py-3">
                              <span
                                className={cn(
                                  'rounded-pill inline-flex px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap',
                                  statusChip(b),
                                )}
                              >
                                {bookingStatusLabel(b.status, Boolean(b.checkedInAt))}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              ) : null}

              {activeTab === 'lapangan' ? (
                <CourtsAndPricingTab key={venue.id} userId={user.id} venue={venue} />
              ) : null}

              {activeTab === 'pembayaran' ? (
                <PaymentsAndPayoutsTab
                  userId={user.id}
                  venue={venue}
                  bookings={dashboard.allBookings}
                  payouts={dashboard.payouts}
                  todayStr={dashboard.todayStr}
                />
              ) : null}

              {activeTab === 'profil' ? (
                <VenueProfileAndPhotosTab
                  key={venue.id}
                  userId={user.id}
                  venue={venue}
                  allFacilities={FACILITIES}
                />
              ) : null}

              {activeTab === 'laporan' ? <ReportTab rows={dashboard.allBookings} /> : null}
            </div>
          </>
        )}
      </main>

      {walkInPreset !== null && dashboard && now ? (
        <WalkInModal
          userId={user.id}
          venue={venue}
          dates={dashboard.dates}
          todayStr={dashboard.todayStr}
          now={now}
          initialDate={dashboard.tanggal}
          initialCourtId={walkInPreset.courtId}
          initialHour={walkInPreset.hour}
          onClose={() => setWalkInPreset(null)}
        />
      ) : null}

      {blockModalOpen && dashboard ? (
        <BlockSlotModal
          userId={user.id}
          venue={venue}
          dates={dashboard.dates}
          todayStr={dashboard.todayStr}
          initialDate={dashboard.tanggal}
          onClose={() => setBlockModalOpen(false)}
        />
      ) : null}
    </div>
  );
}

function ReportTab({ rows }: { rows: MitraBookingRow[] }) {
  const active = rows.filter((b) => b.status !== 'batal');
  const paid = active.filter((b) => b.status === 'lunas' || b.status === 'selesai');
  const hoursSold = active.reduce((sum, b) => sum + b.hours.length, 0);
  const cards: Array<[string, string]> = [
    ['Booking aktif (7 hari)', String(active.length)],
    [
      'Online vs walk-in',
      `${active.filter((b) => b.sumber === 'online').length} / ${active.filter((b) => b.sumber === 'walk_in').length}`,
    ],
    ['Jam terjual', `${hoursSold} jam`],
    ['Total transaksi lunas', formatRupiah(paid.reduce((s, b) => s + b.total, 0))],
    ['Dibatalkan', String(rows.length - active.length)],
    ['Sudah check-in', String(active.filter((b) => b.checkedInAt).length)],
  ];
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="font-display text-ink text-[20px] font-bold">Ringkasan laporan</h2>
      <p className="text-muted text-[13px]">
        Dihitung dari data contoh dan booking di browser ini.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-card-sm border-border bg-bg border p-4">
            <p className="text-muted text-[13px]">{label}</p>
            <p className="font-display text-ink mt-1 text-[22px] font-extrabold">{value}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
