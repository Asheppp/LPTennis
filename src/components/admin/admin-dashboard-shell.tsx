'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { LpLogo } from '@/components/brand/lp-logo';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { cn, formatJam, formatRupiah } from '@/lib/format';
import type { getAdminDashboardData } from '@/lib/admin';

type AdminData = Awaited<ReturnType<typeof getAdminDashboardData>>;
type AdminTabId = 'venues' | 'info_saja' | 'transaksi' | 'unggulan';

const ADMIN_TABS: Array<{ id: AdminTabId; label: string }> = [
  { id: 'venues', label: 'Verifikasi & Komisi Venue' },
  { id: 'info_saja', label: 'Venue Info Saja' },
  { id: 'transaksi', label: 'Transaksi, Refund & Pencairan' },
  { id: 'unggulan', label: 'Venue Unggulan Hero' },
];

export function AdminDashboardShell({ data, adminName }: { data: AdminData; adminName: string }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTabId>('venues');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // State lokal untuk edit venue (A-01 & A-04)
  const [venueEdits, setVenueEdits] = useState<
    Record<
      string,
      {
        terverifikasi: boolean;
        kontakResmi: string;
        status: 'mitra' | 'info_saja' | 'instansi';
        skemaBiaya: 'komisi' | 'langganan' | 'gratis_awal';
        komisiPersen: number;
        biayaLanggananBulanan: number;
        ownerId: string;
      }
    >
  >(() => {
    const initial: Record<
      string,
      {
        terverifikasi: boolean;
        kontakResmi: string;
        status: 'mitra' | 'info_saja' | 'instansi';
        skemaBiaya: 'komisi' | 'langganan' | 'gratis_awal';
        komisiPersen: number;
        biayaLanggananBulanan: number;
        ownerId: string;
      }
    > = {};
    for (const v of data.venues) {
      initial[v.id] = {
        terverifikasi: v.terverifikasi,
        kontakResmi: v.kontakResmi ?? '',
        status: v.status,
        skemaBiaya: v.skemaBiaya,
        komisiPersen: v.komisiPersen,
        biayaLanggananBulanan: v.biayaLanggananBulanan,
        ownerId: v.ownerId ?? '',
      };
    }
    return initial;
  });

  // State pendaftaran venue baru (A-01)
  const [newNama, setNewNama] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newKecamatan, setNewKecamatan] = useState('Banyumanik');
  const [newAlamat, setNewAlamat] = useState('');
  const [newKontak, setNewKontak] = useState('');
  const [newStatus, setNewStatus] = useState<'mitra' | 'info_saja' | 'instansi'>('mitra');

  // State urutan hero unggulan (A-05)
  const [featuredIds, setFeaturedIds] = useState<string[]>(() =>
    data.venues
      .filter((v) => v.unggulan && v.status === 'mitra' && v.terverifikasi && v.hasLapanganPhoto)
      .sort((a, b) => (a.urutanUnggulan ?? 99) - (b.urutanUnggulan ?? 99))
      .map((v) => v.id),
  );

  const [refundReasonMap, setRefundReasonMap] = useState<Record<string, string>>({});
  const [txFilter, setTxFilter] = useState<string>('all');

  function setEditField<K extends keyof (typeof venueEdits)[string]>(
    venueId: string,
    key: K,
    value: (typeof venueEdits)[string][K],
  ) {
    setVenueEdits((prev) => ({
      ...prev,
      [venueId]: {
        ...prev[venueId]!,
        [key]: value,
      },
    }));
  }

  async function saveVenueChanges(
    venueId: string,
    overridePatch?: Partial<(typeof venueEdits)[string]>,
  ) {
    setStatusMsg(null);
    setErrorMsg(null);
    const current = { ...venueEdits[venueId]!, ...overridePatch };
    const res = await fetch('/api/admin/venues', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        venueId,
        status: current.status,
        terverifikasi: current.terverifikasi,
        kontakResmi: current.kontakResmi || null,
        skemaBiaya: current.skemaBiaya,
        komisiPersen: Number(current.komisiPersen),
        biayaLanggananBulanan: Number(current.biayaLanggananBulanan),
        ownerId: current.ownerId || null,
      }),
    });
    const resData = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(resData.error ?? 'Gagal memperbarui venue.');
      return;
    }
    setStatusMsg('Data venue dan verifikasi berhasil disimpan.');
    router.refresh();
  }

  async function handleCreateVenue(e: FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch('/api/admin/venues', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nama: newNama,
        slug: newSlug,
        kecamatan: newKecamatan,
        alamat: newAlamat,
        kontakResmi: newKontak || null,
        status: newStatus,
        terverifikasi: false,
      }),
    });
    const resData = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(resData.error ?? 'Gagal menambahkan venue.');
      return;
    }
    setNewNama('');
    setNewSlug('');
    setNewAlamat('');
    setNewKontak('');
    setStatusMsg('Venue baru berhasil didaftarkan.');
    router.refresh();
  }

  function moveFeatured(index: number, delta: -1 | 1) {
    setFeaturedIds((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index]!;
      copy[index] = copy[target]!;
      copy[target] = temp;
      return copy;
    });
  }

  async function saveFeaturedOrder() {
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch('/api/admin/featured', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderedVenueIds: featuredIds }),
    });
    const resData = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(resData.error ?? 'Gagal menyimpan urutan hero.');
      return;
    }
    setStatusMsg('Urutan venue unggulan hero beranda berhasil diperbarui.');
    router.refresh();
  }

  async function handleRefund(bookingId: string) {
    setStatusMsg(null);
    setErrorMsg(null);
    const alasan = refundReasonMap[bookingId]?.trim() || 'Permintaan pembatalan / komplain pemain';
    const res = await fetch('/api/admin/refunds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingId, alasan }),
    });
    const resData = (await res.json()) as { error?: string; kode?: string };
    if (!res.ok) {
      setErrorMsg(resData.error ?? 'Gagal memproses refund.');
      return;
    }
    setStatusMsg(`Refund untuk booking ${resData.kode} berhasil diproses dan slot dilepas.`);
    router.refresh();
  }

  async function handlePayoutStatus(
    payoutId: string,
    status: 'menunggu' | 'diproses' | 'dicairkan',
  ) {
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch('/api/admin/payouts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payoutId, status }),
    });
    if (!res.ok) {
      setErrorMsg('Gagal memperbarui status pencairan.');
      return;
    }
    setStatusMsg('Status pencairan dana diperbarui.');
    router.refresh();
  }

  const infoSajaVenues = data.venues.filter((v) => v.status !== 'mitra');
  const mitraAndAllVenues = data.venues;
  const eligibleHeroVenues = data.venues.filter(
    (v) => v.status === 'mitra' && v.terverifikasi && v.hasLapanganPhoto,
  );
  const filteredBookings =
    txFilter === 'all' ? data.bookings : data.bookings.filter((b) => b.status === txFilter);

  return (
    <div className="bg-bg flex min-h-dvh flex-col lg:flex-row">
      <aside className="dark-surface bg-navy-900 text-surface order-2 flex w-full shrink-0 flex-col justify-between p-5 lg:order-1 lg:w-64">
        <div>
          <Link href="/" className="inline-flex min-h-[44px] items-center">
            <LpLogo tone="dark" size="dashboard" />
          </Link>
          <p className="mt-2 text-[12px] font-semibold tracking-wider text-sky-300 uppercase">
            Panel Admin LP Tennis
          </p>

          <nav aria-label="Menu admin" className="mt-6 flex flex-col gap-1">
            {ADMIN_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setStatusMsg(null);
                    setErrorMsg(null);
                  }}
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
          <p className="text-surface text-[13px] font-semibold">{adminName}</p>
          <p className="text-muted-dark text-[12px]">Admin</p>
          <div className="mt-3 flex gap-2">
            <Link
              href="/"
              className="rounded-control border-navy-600 text-muted-dark hover:bg-navy-700 hover:text-surface inline-flex min-h-[44px] flex-1 items-center justify-center border px-3 text-[13px] font-semibold"
            >
              Beranda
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

      <main id="main-content" className="order-1 min-w-0 flex-1 p-4 sm:p-6 lg:order-2 lg:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[13px] font-semibold text-blue-600">Operasional Semarang</p>
            <h1 className="font-display text-ink mt-1 text-[28px] font-extrabold sm:text-[32px]">
              Dashboard Admin LP Tennis
            </h1>
          </div>
          <div className="flex flex-wrap gap-3 text-[13px]">
            <span className="rounded-pill border-border bg-surface text-ink border px-3 py-1.5 font-semibold">
              {data.venues.filter((v) => v.status === 'mitra' && v.terverifikasi).length} Mitra
              Terverifikasi
            </span>
            <span className="rounded-pill border-border bg-surface text-ink border px-3 py-1.5 font-semibold">
              {infoSajaVenues.length} Venue Info Saja
            </span>
          </div>
        </div>

        {statusMsg ? (
          <p
            role="status"
            className="rounded-control border-border text-navy-900 mt-4 border bg-sky-100 px-4 py-2.5 text-[14px] font-medium"
          >
            {statusMsg}
          </p>
        ) : null}
        {errorMsg ? (
          <p
            role="alert"
            className="rounded-control border-danger-border bg-danger-bg text-danger mt-4 border px-4 py-2.5 text-[14px] font-medium"
          >
            {errorMsg}
          </p>
        ) : null}

        <div className="mt-6">
          {activeTab === 'venues' ? (
            <div className="space-y-6">
              <Card className="p-5 sm:p-6">
                <h2 className="font-display text-ink text-[20px] font-bold">
                  Daftarkan Venue Baru (A-01)
                </h2>
                <form
                  onSubmit={handleCreateVenue}
                  className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
                >
                  <Input
                    name="new-nama"
                    label="Nama venue"
                    required
                    value={newNama}
                    onChange={(e) => setNewNama(e.target.value)}
                    placeholder="Contoh: [Venue G]"
                  />
                  <Input
                    name="new-slug"
                    label="Slug URL"
                    required
                    value={newSlug}
                    onChange={(e) => setNewSlug(e.target.value)}
                    placeholder="venue-g"
                  />
                  <Input
                    name="new-kec"
                    label="Kecamatan"
                    required
                    value={newKecamatan}
                    onChange={(e) => setNewKecamatan(e.target.value)}
                  />
                  <Input
                    name="new-alamat"
                    label="Alamat lengkap"
                    required
                    value={newAlamat}
                    onChange={(e) => setNewAlamat(e.target.value)}
                  />
                  <Input
                    name="new-kontak"
                    label="Kontak WhatsApp resmi"
                    value={newKontak}
                    onChange={(e) => setNewKontak(e.target.value)}
                    placeholder="0812xxxxxxxx"
                  />
                  <Select
                    name="new-status"
                    label="Status awal"
                    value={newStatus}
                    onChange={(e) =>
                      setNewStatus(e.target.value as 'mitra' | 'info_saja' | 'instansi')
                    }
                  >
                    <option value="mitra">Mitra</option>
                    <option value="info_saja">Info Saja</option>
                    <option value="instansi">Instansi</option>
                  </Select>
                  <div className="sm:col-span-2 lg:col-span-3">
                    <Button type="submit" variant="primary">
                      + Tambah Venue
                    </Button>
                  </div>
                </form>
              </Card>

              <div className="space-y-4">
                {mitraAndAllVenues.map((venue) => {
                  const edit = venueEdits[venue.id]!;
                  return (
                    <Card key={venue.id} className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display text-ink text-[18px] font-bold">
                            {venue.nama}{' '}
                            <span className="text-muted font-sans text-[13px] font-normal">
                              ({venue.kecamatan})
                            </span>
                          </h3>
                          <p className="text-muted text-[13px]">{venue.alamat}</p>
                        </div>

                        <label className="rounded-control border-border bg-bg text-ink flex min-h-[44px] cursor-pointer items-center gap-2 border px-3 text-[13px] font-semibold">
                          <input
                            type="checkbox"
                            checked={edit.terverifikasi}
                            onChange={(e) =>
                              setEditField(venue.id, 'terverifikasi', e.target.checked)
                            }
                            className="accent-navy-900 h-4 w-4"
                          />
                          Kontak &amp; Venue Terverifikasi
                        </label>
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                        <Select
                          name={`status-${venue.id}`}
                          label="Status"
                          value={edit.status}
                          onChange={(e) =>
                            setEditField(
                              venue.id,
                              'status',
                              e.target.value as 'mitra' | 'info_saja' | 'instansi',
                            )
                          }
                        >
                          <option value="mitra">Mitra</option>
                          <option value="info_saja">Info Saja</option>
                          <option value="instansi">Instansi</option>
                        </Select>

                        <Input
                          name={`kontak-${venue.id}`}
                          label="Kontak resmi (WA)"
                          value={edit.kontakResmi}
                          onChange={(e) => setEditField(venue.id, 'kontakResmi', e.target.value)}
                          placeholder="6281..."
                        />

                        <Select
                          name={`owner-${venue.id}`}
                          label="Akun mitra"
                          value={edit.ownerId}
                          onChange={(e) => setEditField(venue.id, 'ownerId', e.target.value)}
                        >
                          <option value="">Belum ditautkan</option>
                          {data.mitraUsers.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.nama} ({u.email})
                            </option>
                          ))}
                        </Select>

                        <Select
                          name={`skema-${venue.id}`}
                          label="Skema biaya (A-04)"
                          value={edit.skemaBiaya}
                          onChange={(e) =>
                            setEditField(
                              venue.id,
                              'skemaBiaya',
                              e.target.value as 'komisi' | 'langganan' | 'gratis_awal',
                            )
                          }
                        >
                          <option value="komisi">Komisi (%)</option>
                          <option value="langganan">Langganan Bulanan</option>
                          <option value="gratis_awal">Gratis Awal</option>
                        </Select>

                        <Input
                          name={`komisi-${venue.id}`}
                          label="Komisi (%)"
                          type="number"
                          min={0}
                          max={50}
                          value={String(edit.komisiPersen)}
                          onChange={(e) =>
                            setEditField(venue.id, 'komisiPersen', Number(e.target.value))
                          }
                        />

                        <Input
                          name={`langganan-${venue.id}`}
                          label="Langganan (Rp/bln)"
                          type="number"
                          min={0}
                          value={String(edit.biayaLanggananBulanan)}
                          onChange={(e) =>
                            setEditField(venue.id, 'biayaLanggananBulanan', Number(e.target.value))
                          }
                        />
                      </div>

                      <div className="mt-4 flex justify-end">
                        <Button
                          type="button"
                          variant="primary"
                          onClick={() => saveVenueChanges(venue.id)}
                        >
                          Simpan Perubahan Venue
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          ) : null}

          {activeTab === 'info_saja' ? (
            <Card className="p-5 sm:p-6">
              <h2 className="font-display text-ink text-[20px] font-bold">
                Daftar Venue &quot;Info Saja&quot; / Belum Mitra (A-02)
              </h2>
              <p className="text-muted mt-1 text-[14px]">
                Kontak yang belum terverifikasi hanya tampil untuk Admin di sini dan tidak pernah
                ditampilkan di halaman publik pemain.
              </p>

              <div className="mt-5 space-y-4">
                {infoSajaVenues.length === 0 ? (
                  <p className="text-muted text-[14px]">Tidak ada venue info saja saat ini.</p>
                ) : (
                  infoSajaVenues.map((venue) => {
                    const edit = venueEdits[venue.id]!;
                    const cleanWa = edit.kontakResmi.replace(/[^0-9]/g, '');
                    return (
                      <div
                        key={venue.id}
                        className="rounded-card-sm border-border bg-bg flex flex-col justify-between gap-4 border p-4 md:flex-row md:items-end"
                      >
                        <div className="space-y-1">
                          <h3 className="font-display text-ink text-[17px] font-bold">
                            {venue.nama}
                          </h3>
                          <p className="text-muted text-[13px]">
                            {venue.kecamatan} · {venue.alamat}
                          </p>
                          <p className="text-muted text-[12px] font-semibold">
                            Status: {venue.status} · Verifikasi:{' '}
                            {venue.terverifikasi ? 'Ya' : 'Belum'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-end gap-2.5">
                          <div className="w-52">
                            <Input
                              name={`info-wa-${venue.id}`}
                              label="Nomor WhatsApp pengelola"
                              value={edit.kontakResmi}
                              onChange={(e) =>
                                setEditField(venue.id, 'kontakResmi', e.target.value)
                              }
                              placeholder="6281xxxxxxxx"
                            />
                          </div>
                          {cleanWa ? (
                            <a
                              href={`https://wa.me/${cleanWa}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-control border-border-strong bg-surface text-ink inline-flex min-h-[44px] items-center border px-4 text-[14px] font-semibold hover:bg-sky-100"
                            >
                              WhatsApp Pengelola
                            </a>
                          ) : null}
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => saveVenueChanges(venue.id)}
                          >
                            Simpan Kontak
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            onClick={() =>
                              saveVenueChanges(venue.id, {
                                status: 'mitra',
                                terverifikasi: true,
                              })
                            }
                          >
                            Verifikasi Jadi Mitra
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          ) : null}

          {activeTab === 'transaksi' ? (
            <div className="space-y-6">
              <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-ink text-[20px] font-bold">
                    Pantau Transaksi &amp; Refund (A-03)
                  </h2>
                  <div className="w-48">
                    <Select
                      name="tx-filter"
                      label="Filter status"
                      value={txFilter}
                      onChange={(e) => setTxFilter(e.target.value)}
                    >
                      <option value="all">Semua status</option>
                      <option value="lunas">Lunas</option>
                      <option value="menunggu_bayar">Menunggu bayar</option>
                      <option value="selesai">Selesai</option>
                      <option value="batal">Batal / Refund</option>
                    </Select>
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-[14px]">
                    <thead>
                      <tr className="border-border text-muted border-b text-[12px] uppercase">
                        <th className="py-2.5 pr-3">Kode</th>
                        <th className="py-2.5 pr-3">Venue &amp; Jadwal</th>
                        <th className="py-2.5 pr-3">Pemesan</th>
                        <th className="py-2.5 pr-3">Total</th>
                        <th className="py-2.5 pr-3">Status</th>
                        <th className="py-2.5">Tindakan Refund</th>
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {filteredBookings.map((b) => (
                        <tr key={b.id}>
                          <td className="text-ink py-3 pr-3 font-mono text-[13px] font-bold">
                            {b.kode}
                          </td>
                          <td className="py-3 pr-3">
                            <p className="text-ink font-semibold">{b.venueName}</p>
                            <p className="text-muted text-[12px]">
                              {b.tanggal} · {b.hours.map(formatJam).join(', ')}
                            </p>
                          </td>
                          <td className="py-3 pr-3">
                            <p className="text-ink">{b.pemesanNama}</p>
                            <p className="text-muted text-[12px]">{b.pemesanNoWa}</p>
                          </td>
                          <td className="text-ink py-3 pr-3 font-bold">{formatRupiah(b.total)}</td>
                          <td className="text-ink py-3 pr-3 text-[12px] font-bold uppercase">
                            {b.status} ({b.paymentStatus})
                          </td>
                          <td className="py-3">
                            {b.status === 'lunas' ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  aria-label={`Alasan refund ${b.kode}`}
                                  placeholder="Alasan refund..."
                                  value={refundReasonMap[b.id] ?? ''}
                                  onChange={(e) =>
                                    setRefundReasonMap((prev) => ({
                                      ...prev,
                                      [b.id]: e.target.value,
                                    }))
                                  }
                                  className="rounded-control border-border-strong bg-surface min-h-[44px] border px-2.5 text-[13px]"
                                />
                                <Button
                                  type="button"
                                  variant="secondary"
                                  onClick={() => handleRefund(b.id)}
                                >
                                  Refund
                                </Button>
                              </div>
                            ) : (
                              <span className="text-muted text-[12px]">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card className="p-5 sm:p-6">
                <h2 className="font-display text-ink text-[20px] font-bold">
                  Permintaan Pencairan Dana Mitra
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-[14px]">
                    <thead>
                      <tr className="border-border text-muted border-b text-[12px] uppercase">
                        <th className="py-2.5 pr-4">Venue</th>
                        <th className="py-2.5 pr-4">Periode</th>
                        <th className="py-2.5 pr-4">Jumlah</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {data.payouts.map((p) => (
                        <tr key={p.id}>
                          <td className="text-ink py-3 pr-4 font-semibold">{p.venueName}</td>
                          <td className="text-muted py-3 pr-4">{p.periode}</td>
                          <td className="text-ink py-3 pr-4 font-bold">{formatRupiah(p.jumlah)}</td>
                          <td className="py-3">
                            <select
                              aria-label={`Status pencairan ${p.venueName}`}
                              value={p.status}
                              onChange={(e) =>
                                handlePayoutStatus(
                                  p.id,
                                  e.target.value as 'menunggu' | 'diproses' | 'dicairkan',
                                )
                              }
                              className="rounded-control border-border-strong bg-surface text-ink min-h-[44px] border px-3 text-[13px] font-semibold"
                            >
                              <option value="menunggu">Menunggu</option>
                              <option value="diproses">Diproses</option>
                              <option value="dicairkan">Dicairkan</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          ) : null}

          {activeTab === 'unggulan' ? (
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-ink text-[20px] font-bold">
                    Venue Unggulan Hero Beranda (A-05)
                  </h2>
                  <p className="text-muted mt-1 text-[14px]">
                    Pilih 4 sampai 6 venue mitra terverifikasi yang memiliki foto lapangan. Urutan
                    ini langsung menentukan slide hero di beranda.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  disabled={featuredIds.length < 4 || featuredIds.length > 6}
                  onClick={saveFeaturedOrder}
                >
                  Simpan Urutan Hero ({featuredIds.length})
                </Button>
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-2">
                <div className="space-y-3">
                  <h3 className="font-display text-ink text-[17px] font-bold">
                    Urutan Slide Aktif ({featuredIds.length} / 6)
                  </h3>
                  {featuredIds.map((id, index) => {
                    const venue = eligibleHeroVenues.find((v) => v.id === id);
                    if (!venue) return null;
                    return (
                      <div
                        key={id}
                        className="rounded-card-sm border-navy-900 flex items-center justify-between gap-3 border bg-sky-100/50 p-3.5"
                      >
                        <div className="flex items-center gap-3">
                          <span className="rounded-control bg-navy-900 font-display text-surface inline-flex h-9 w-9 items-center justify-center text-[15px] font-extrabold">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <div>
                            <p className="font-display text-ink text-[15px] font-bold">
                              {venue.nama}
                            </p>
                            <p className="text-muted text-[12px]">{venue.kecamatan}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={index === 0}
                            onClick={() => moveFeatured(index, -1)}
                          >
                            Naik
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={index === featuredIds.length - 1}
                            onClick={() => moveFeatured(index, 1)}
                          >
                            Turun
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() =>
                              setFeaturedIds((prev) => prev.filter((item) => item !== id))
                            }
                          >
                            Hapus
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-3">
                  <h3 className="font-display text-ink text-[17px] font-bold">
                    Venue Terverifikasi Tersedia
                  </h3>
                  {eligibleHeroVenues
                    .filter((v) => !featuredIds.includes(v.id))
                    .map((venue) => (
                      <div
                        key={venue.id}
                        className="rounded-card-sm border-border bg-bg flex items-center justify-between gap-3 border p-3.5"
                      >
                        <div>
                          <p className="font-display text-ink text-[15px] font-bold">
                            {venue.nama}
                          </p>
                          <p className="text-muted text-[12px]">{venue.kecamatan}</p>
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          disabled={featuredIds.length >= 6}
                          onClick={() => setFeaturedIds((prev) => [...prev, venue.id])}
                        >
                          + Tambah ke Hero
                        </Button>
                      </div>
                    ))}
                </div>
              </div>
            </Card>
          ) : null}
        </div>
      </main>
    </div>
  );
}
