'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LpLogo } from '@/components/brand/lp-logo';
import { ResetDemoButton } from '@/components/layout/reset-demo-button';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { showToast } from '@/components/ui/toast';
import { cn, formatJam, formatRupiah } from '@/lib/format';
import {
  getAllUsers,
  getAllVenues,
  isVenueBookable,
  venueHref,
  type BookingStatus,
  type VenueRecord,
  type VenueStatus,
} from '@/lib/store';
import {
  adminRefundBooking,
  AdminError,
  approveVenueApplication,
  getAdminBookings,
  getAllPayouts,
  getFeaturedVenues,
  moveFeaturedVenue,
  publishDraftVenue,
  rejectVenueApplication,
  setVenueCommission,
  setVenueFlag,
  setVenueStatus,
  type VenueFlag,
} from '@/lib/store/admin';
import { logout, type PublicUser } from '@/lib/store/auth';
import { bookingStatusLabel, paymentMethodLabel } from '@/lib/store/booking';
import { useClientNow, useDemoState } from '@/lib/store/hooks';
import { payoutStatusLabel, setPayoutStatus } from '@/lib/store/mitra';
import { getWibTodayString } from '@/lib/timezone';

type AdminTabId = 'venue' | 'unggulan' | 'pengajuan' | 'transaksi' | 'data';

const STATUS_LABEL: Record<VenueStatus, string> = {
  mitra: 'Mitra',
  info_saja: 'Info saja',
  instansi: 'Instansi',
  draf: 'Draf',
};

function run(action: () => void, success?: string) {
  try {
    action();
    if (success) showToast(success);
  } catch (err) {
    showToast(err instanceof AdminError ? err.message : 'Gagal menyimpan perubahan.', 'danger');
  }
}

function Toggle({
  checked,
  label,
  onChange,
  disabled,
}: {
  checked: boolean;
  label: string;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-40"
    >
      <span
        className={cn(
          'rounded-pill relative inline-flex h-6 w-11 items-center border transition-colors',
          checked ? 'border-navy-900 bg-navy-900' : 'border-border-strong bg-bg',
        )}
      >
        <span
          className={cn(
            'bg-surface rounded-pill absolute h-4.5 w-4.5 shadow-sm transition-transform',
            checked ? 'translate-x-[22px]' : 'translate-x-[3px]',
          )}
        />
      </span>
    </button>
  );
}

export function AdminDashboardShell({ user }: { user: PublicUser }) {
  const router = useRouter();
  const state = useDemoState();
  const now = useClientNow();
  const [activeTab, setActiveTab] = useState<AdminTabId>('venue');
  const [txFilter, setTxFilter] = useState<'all' | BookingStatus>('all');

  const venues = useMemo(() => getAllVenues(state), [state]);
  const featured = useMemo(() => getFeaturedVenues(state), [state]);
  const users = useMemo(() => getAllUsers(state), [state]);
  const bookings = useMemo(() => (now ? getAdminBookings(state, now) : []), [state, now]);
  const payouts = useMemo(() => (now ? getAllPayouts(state, now) : []), [state, now]);
  const pendingApplications = state.applications.filter((a) => a.status === 'menunggu');
  const todayStr = now ? getWibTodayString(now) : '';

  const tabs: Array<{ id: AdminTabId; label: string; badge?: number }> = [
    { id: 'venue', label: 'Venue & verifikasi' },
    { id: 'unggulan', label: 'Venue unggulan' },
    { id: 'pengajuan', label: 'Pengajuan venue', badge: pendingApplications.length },
    { id: 'transaksi', label: 'Transaksi & pencairan' },
    { id: 'data', label: 'Data demo' },
  ];

  function ownerName(venue: VenueRecord) {
    return users.find((u) => u.id === venue.ownerId)?.nama ?? '-';
  }

  function handleLogout() {
    logout();
    router.push('/');
  }

  const kpis: Array<[string, string]> = [
    ['Venue publik', String(venues.filter((v) => v.status !== 'draf').length)],
    ['Bisa dibooking', String(venues.filter(isVenueBookable).length)],
    [
      'Booking hari ini',
      String(bookings.filter((b) => b.booking.tanggal === todayStr && b.status !== 'batal').length),
    ],
    ['Pengajuan menunggu', String(pendingApplications.length)],
  ];

  const visibleBookings = bookings.filter((b) => txFilter === 'all' || b.status === txFilter);

  return (
    <div className="bg-bg flex min-h-dvh flex-col lg:flex-row">
      <aside className="dark-surface bg-navy-900 text-surface order-2 flex w-full shrink-0 flex-col justify-between p-5 lg:order-1 lg:min-h-dvh lg:w-64">
        <div>
          <Link href="/" className="inline-flex min-h-[44px] items-center">
            <LpLogo tone="dark" size="dashboard" />
          </Link>
          <nav aria-label="Menu dashboard admin" className="mt-6 flex flex-col gap-1">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'rounded-control duration-fast flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 px-3.5 text-left text-[14px] font-semibold transition-colors',
                    active
                      ? 'text-navy-900 bg-sky-300 font-bold'
                      : 'text-muted-dark hover:bg-navy-700 hover:text-surface',
                  )}
                >
                  {tab.label}
                  {tab.badge ? (
                    <span className="rounded-pill bg-status-wait text-ink px-2 py-0.5 text-[11px] font-bold">
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
        <div className="border-navy-600 mt-8 border-t pt-4">
          <p className="text-surface text-[13px] font-semibold">{user.nama}</p>
          <p className="text-muted-dark text-[12px]">Admin LP Tennis · akun demo</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <ResetDemoButton tone="dark" className="flex-1" />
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
        <p className="text-[13px] font-semibold text-blue-600">Dashboard Admin</p>
        <h1 className="font-display text-ink mt-1 text-[26px] font-extrabold sm:text-[32px]">
          Kelola LP Tennis
        </h1>
        <p className="text-muted mt-1 text-[14px]">
          Semua perubahan tersimpan di browser ini dan langsung terlihat di halaman pemain.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {kpis.map(([label, value]) => (
            <Card key={label} size="sm" className="p-4">
              <p className="text-muted text-[13px] font-medium">{label}</p>
              <p className="font-display text-ink mt-1 text-[26px] font-extrabold">
                {now ? value : '–'}
              </p>
            </Card>
          ))}
        </div>

        <div className="mt-6">
          {activeTab === 'venue' ? (
            <Card className="p-4 sm:p-6">
              <h2 className="font-display text-ink text-[20px] font-bold">
                Venue &amp; verifikasi
              </h2>
              <p className="text-muted text-[13px]">
                Bisa booking butuh status mitra dan terverifikasi. Unggulan butuh bisa booking.
                Mematikan satu syarat ikut mematikan turunannya.
              </p>
              <div className="relative mt-4 overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-[14px]">
                  <thead>
                    <tr className="border-border text-muted border-b text-[12px] uppercase">
                      <th className="py-2.5 pr-3">Venue</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5 pr-1 text-center">Terverifikasi</th>
                      <th className="py-2.5 pr-1 text-center">Bisa booking</th>
                      <th className="py-2.5 pr-1 text-center">Unggulan</th>
                      <th className="py-2.5 pr-3">Komisi</th>
                      <th className="py-2.5">Pemilik</th>
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {venues.map((venue) => {
                      const toggle = (flag: VenueFlag, value: boolean) =>
                        run(() => setVenueFlag(venue.id, flag, value));
                      const isDraft = venue.status === 'draf';
                      return (
                        <tr key={venue.id}>
                          <td className="py-2.5 pr-3">
                            {isDraft ? (
                              <span className="text-ink font-semibold">{venue.nama}</span>
                            ) : (
                              <Link
                                href={venueHref(venue.slug)}
                                className="text-ink font-semibold hover:text-blue-600 hover:underline"
                              >
                                {venue.nama}
                              </Link>
                            )}
                            <span className="text-muted block text-[12px]">{venue.kecamatan}</span>
                          </td>
                          <td className="py-2.5 pr-3">
                            {isDraft ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-pill bg-slot-prime text-ink px-2.5 py-1 text-[12px] font-bold">
                                  Draf
                                </span>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  onClick={() =>
                                    run(
                                      () => publishDraftVenue(venue.id),
                                      `${venue.nama} diterbitkan sebagai mitra.`,
                                    )
                                  }
                                >
                                  Terbitkan
                                </Button>
                              </div>
                            ) : (
                              <select
                                aria-label={`Status ${venue.nama}`}
                                value={venue.status}
                                onChange={(e) =>
                                  run(() =>
                                    setVenueStatus(
                                      venue.id,
                                      e.target.value as Exclude<VenueStatus, 'draf'>,
                                    ),
                                  )
                                }
                                className="rounded-control border-border-strong bg-surface text-ink min-h-[44px] border px-2 text-[13px]"
                              >
                                {(['mitra', 'info_saja', 'instansi'] as const).map((s) => (
                                  <option key={s} value={s}>
                                    {STATUS_LABEL[s]}
                                  </option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td className="py-1 text-center">
                            <Toggle
                              label={`Terverifikasi: ${venue.nama}`}
                              checked={venue.terverifikasi}
                              onChange={(v) => toggle('terverifikasi', v)}
                            />
                          </td>
                          <td className="py-1 text-center">
                            <Toggle
                              label={`Bisa booking: ${venue.nama}`}
                              checked={venue.bisaBooking}
                              disabled={isDraft}
                              onChange={(v) => toggle('bisaBooking', v)}
                            />
                          </td>
                          <td className="py-1 text-center">
                            <Toggle
                              label={`Unggulan: ${venue.nama}`}
                              checked={venue.unggulan}
                              disabled={isDraft}
                              onChange={(v) => toggle('unggulan', v)}
                            />
                            {venue.unggulan && venue.urutanUnggulan ? (
                              <span className="text-muted block text-[11px]">
                                #{venue.urutanUnggulan}
                              </span>
                            ) : null}
                          </td>
                          <td className="py-2.5 pr-3">
                            <label className="sr-only" htmlFor={`komisi-${venue.id}`}>
                              Komisi {venue.nama} (%)
                            </label>
                            <input
                              key={`${venue.id}-${venue.komisiPersen}`}
                              id={`komisi-${venue.id}`}
                              type="number"
                              min={0}
                              max={30}
                              step={0.5}
                              defaultValue={venue.komisiPersen}
                              onBlur={(e) => {
                                const next = Number(e.target.value);
                                if (next !== venue.komisiPersen) {
                                  run(
                                    () => setVenueCommission(venue.id, next),
                                    `Komisi ${venue.nama} jadi ${next}%.`,
                                  );
                                }
                              }}
                              className="rounded-control border-border-strong bg-surface text-ink min-h-[44px] w-20 border px-2 text-[13px]"
                            />
                            <span className="text-muted ml-1 text-[12px]">%</span>
                          </td>
                          <td className="text-muted py-2.5 text-[13px]">{ownerName(venue)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}

          {activeTab === 'unggulan' ? (
            <Card className="p-4 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-ink text-[20px] font-bold">
                    Urutan venue unggulan (hero beranda)
                  </h2>
                  <p className="text-muted text-[13px]">
                    Tambah atau hapus unggulan lewat tab Venue. Urutan di sini langsung dipakai hero
                    beranda.
                  </p>
                </div>
                <Link href="/" className="text-[14px] font-semibold text-blue-600 hover:underline">
                  Lihat beranda →
                </Link>
              </div>
              {featured.length === 0 ? (
                <p className="text-muted mt-4 text-[14px]">
                  Belum ada venue unggulan. Hero memakai foto bawaan.
                </p>
              ) : (
                <ol className="mt-4 space-y-2.5">
                  {featured.map((venue, index) => (
                    <li
                      key={venue.id}
                      className="rounded-card-sm border-border bg-bg flex flex-wrap items-center justify-between gap-3 border p-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-display bg-navy-900 text-surface inline-flex h-9 w-9 items-center justify-center rounded-full text-[15px] font-bold">
                          {index + 1}
                        </span>
                        <div>
                          <p className="font-display text-ink text-[15px] font-bold">
                            {venue.nama}
                          </p>
                          <p className="text-muted text-[12px]">{venue.kecamatan}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={index === 0}
                          aria-label={`Naikkan ${venue.nama}`}
                          onClick={() => run(() => moveFeaturedVenue(venue.id, -1))}
                        >
                          ↑
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={index === featured.length - 1}
                          aria-label={`Turunkan ${venue.nama}`}
                          onClick={() => run(() => moveFeaturedVenue(venue.id, 1))}
                        >
                          ↓
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            run(
                              () => setVenueFlag(venue.id, 'unggulan', false),
                              `${venue.nama} dihapus dari unggulan.`,
                            )
                          }
                        >
                          Hapus
                        </Button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          ) : null}

          {activeTab === 'pengajuan' ? (
            <Card className="p-4 sm:p-6">
              <h2 className="font-display text-ink text-[20px] font-bold">Pengajuan venue</h2>
              <p className="text-muted text-[13px]">
                Dari formulir{' '}
                <Link href="/daftar-venue" className="text-blue-600 underline">
                  /daftar-venue
                </Link>
                . Menyetujui pengajuan membuat akun mitra (password demo123) dan venue berstatus
                draf.
              </p>
              {state.applications.length === 0 ? (
                <p className="text-muted mt-4 text-[14px]">Belum ada pengajuan.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {[...state.applications].reverse().map((a) => (
                    <li key={a.id} className="rounded-card-sm border-border bg-bg border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-display text-ink text-[16px] font-bold">
                            {a.namaVenue}
                          </p>
                          <p className="text-muted text-[13px]">
                            {a.kecamatan} · {a.jumlahLapangan} lapangan · {a.alamat}
                          </p>
                          <p className="text-muted mt-1 text-[13px]">
                            {a.namaPemilik} · {a.email} · {a.noWa}
                          </p>
                        </div>
                        {a.status === 'menunggu' ? (
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="primary"
                              onClick={() =>
                                run(() => {
                                  const result = approveVenueApplication(a.id);
                                  showToast(
                                    result.newAccount
                                      ? `Disetujui. Venue draf dibuat, akun mitra ${result.owner.email} / demo123.`
                                      : `Disetujui. Venue draf ditautkan ke akun ${result.owner.email}.`,
                                    'success',
                                  );
                                })
                              }
                            >
                              Setujui
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() =>
                                run(() => rejectVenueApplication(a.id), 'Pengajuan ditolak.')
                              }
                            >
                              Tolak
                            </Button>
                          </div>
                        ) : (
                          <span
                            className={cn(
                              'rounded-pill px-3 py-1 text-[12px] font-bold',
                              a.status === 'disetujui'
                                ? 'bg-success-bg text-success'
                                : 'bg-danger-bg text-danger',
                            )}
                          >
                            {a.status === 'disetujui' ? 'Disetujui' : 'Ditolak'}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          {activeTab === 'transaksi' ? (
            <div className="space-y-6">
              <Card className="p-4 sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="font-display text-ink text-[20px] font-bold">Transaksi</h2>
                  <div>
                    <label htmlFor="tx-filter" className="text-ink text-[13px] font-semibold">
                      Status
                    </label>
                    <select
                      id="tx-filter"
                      value={txFilter}
                      onChange={(e) => setTxFilter(e.target.value as 'all' | BookingStatus)}
                      className="rounded-control border-border-strong bg-surface text-ink ml-2 min-h-[44px] border px-2 text-[13px]"
                    >
                      <option value="all">Semua</option>
                      <option value="lunas">Lunas</option>
                      <option value="menunggu_bayar">Menunggu pembayaran</option>
                      <option value="batal">Dibatalkan</option>
                    </select>
                  </div>
                </div>
                <div className="relative mt-4 max-h-[560px] overflow-auto">
                  <table className="w-full min-w-[820px] text-left text-[14px]">
                    <thead className="bg-surface sticky top-0">
                      <tr className="border-border text-muted border-b text-[12px] uppercase">
                        <th className="py-2.5 pr-3">Kode</th>
                        <th className="py-2.5 pr-3">Venue</th>
                        <th className="py-2.5 pr-3">Jadwal</th>
                        <th className="py-2.5 pr-3">Pemesan</th>
                        <th className="py-2.5 pr-3">Bayar</th>
                        <th className="py-2.5 pr-3">Total</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {visibleBookings.map(({ booking, status, venueNama }) => (
                        <tr key={booking.kode}>
                          <td className="text-ink py-2.5 pr-3 font-mono text-[13px] font-bold">
                            {booking.kode}
                          </td>
                          <td className="text-ink py-2.5 pr-3">{venueNama}</td>
                          <td className="text-muted py-2.5 pr-3 whitespace-nowrap">
                            {booking.tanggal} ·{' '}
                            {booking.slots.map((s) => formatJam(s.jam)).join(', ')}
                          </td>
                          <td className="text-ink py-2.5 pr-3">{booking.pemesanNama}</td>
                          <td className="text-muted py-2.5 pr-3">
                            {paymentMethodLabel(booking.metodeBayar)}
                          </td>
                          <td className="text-ink py-2.5 pr-3 font-bold">
                            {formatRupiah(booking.total)}
                          </td>
                          <td className="py-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-ink text-[12px] font-semibold">
                                {bookingStatusLabel(status, Boolean(booking.checkedInAt))}
                                {booking.refundPada ? ' · refund' : ''}
                              </span>
                              {status === 'lunas' && !booking.checkedInAt ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  onClick={() =>
                                    run(
                                      () => adminRefundBooking(booking.kode),
                                      `${booking.kode} direfund penuh (simulasi).`,
                                    )
                                  }
                                >
                                  Refund
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card className="p-4 sm:p-6">
                <h2 className="font-display text-ink text-[20px] font-bold">Pencairan mitra</h2>
                <p className="text-muted text-[13px]">
                  Mitra mengajukan pencairan, admin menandai sudah ditransfer (simulasi).
                </p>
                <div className="relative mt-4 overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-[14px]">
                    <thead>
                      <tr className="border-border text-muted border-b text-[12px] uppercase">
                        <th className="py-2.5 pr-3">Venue</th>
                        <th className="py-2.5 pr-3">Periode</th>
                        <th className="py-2.5 pr-3">Kotor</th>
                        <th className="py-2.5 pr-3">Komisi</th>
                        <th className="py-2.5 pr-3">Bersih</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {payouts.map((p) => (
                        <tr key={p.id}>
                          <td className="text-ink py-2.5 pr-3">{p.venueNama}</td>
                          <td className="text-muted py-2.5 pr-3 whitespace-nowrap">
                            {p.periodeMulai} s/d {p.periodeSelesai}
                          </td>
                          <td className="text-ink py-2.5 pr-3">{formatRupiah(p.kotor)}</td>
                          <td className="text-muted py-2.5 pr-3">{formatRupiah(p.komisi)}</td>
                          <td className="text-ink py-2.5 pr-3 font-bold">
                            {formatRupiah(p.bersih)}
                          </td>
                          <td className="py-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-ink text-[12px] font-semibold">
                                {payoutStatusLabel(p.status)}
                              </span>
                              {p.status === 'diproses' ? (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  onClick={() => {
                                    setPayoutStatus(p.id, 'dicairkan');
                                    showToast(`Pencairan ${p.venueNama} ditandai dicairkan.`);
                                  }}
                                >
                                  Tandai dicairkan
                                </Button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          ) : null}

          {activeTab === 'data' ? (
            <Card className="p-5 sm:p-6">
              <h2 className="font-display text-ink text-[20px] font-bold">Data demo</h2>
              <p className="text-muted mt-1 max-w-2xl text-[14px]">
                Prototipe ini tidak memakai server atau database. Data venue, akun, dan booking
                contoh dibuat dari kode; semua perubahan (booking baru, walk-in, blokir, edit venue,
                pengajuan) disimpan di localStorage browser ini dengan awalan{' '}
                <code className="bg-bg rounded-xs px-1">lptennis:</code>. Reset mengembalikan
                semuanya ke kondisi awal.
              </p>
              <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                {[
                  ['Booking buatan pengguna', state.bookings.length],
                  ['Booking contoh yang diubah', Object.keys(state.bookingUpdates).length],
                  ['Venue yang diubah', Object.keys(state.venueOverrides).length],
                  ['Blokir slot', state.blocks.length],
                  ['Akun baru', state.users.length],
                  ['Pengajuan venue', state.applications.length],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-card-sm border-border bg-bg border p-3">
                    <dt className="text-muted text-[12px]">{label}</dt>
                    <dd className="font-display text-ink text-[20px] font-extrabold">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5">
                <ResetDemoButton />
              </div>
            </Card>
          ) : null}
        </div>
      </main>
    </div>
  );
}
