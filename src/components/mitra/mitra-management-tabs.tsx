'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { formatJam, formatRupiah } from '@/lib/format';
import { formatPhotoCategoryLabel } from '@/lib/pricing';
import type { CourtSurface, PhotoCategory } from '@prisma/client';

interface CourtItem {
  id: string;
  nama: string;
  permukaan: CourtSurface;
  indoor: boolean;
  lampu: boolean;
  aktif: boolean;
  weekdayOffPeakPrice: number;
  weekdayPrimePrice: number;
  weekendPrimePrice: number;
}

export function CourtsAndPricingTab({
  venueId,
  courts,
  onSaved,
}: {
  venueId: string;
  courts: CourtItem[];
  onSaved: () => void;
}) {
  const [editingCourt, setEditingCourt] = useState<CourtItem | null>(courts[0] ?? null);
  const [nama, setNama] = useState(courts[0]?.nama ?? 'Lapangan Baru');
  const [permukaan, setPermukaan] = useState<CourtSurface>(courts[0]?.permukaan ?? 'hard_court');
  const [indoor, setIndoor] = useState(courts[0]?.indoor ?? false);
  const [lampu, setLampu] = useState(courts[0]?.lampu ?? true);
  const [aktif, setAktif] = useState(courts[0]?.aktif ?? true);
  const [weekdayOffPeakPrice, setWeekdayOffPeakPrice] = useState(
    String(courts[0]?.weekdayOffPeakPrice ?? 110000),
  );
  const [weekdayPrimePrice, setWeekdayPrimePrice] = useState(
    String(courts[0]?.weekdayPrimePrice ?? 150000),
  );
  const [weekendPrimePrice, setWeekendPrimePrice] = useState(
    String(courts[0]?.weekendPrimePrice ?? 160000),
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  function loadCourt(c: CourtItem | null) {
    setEditingCourt(c);
    setFeedback(null);
    if (c) {
      setNama(c.nama);
      setPermukaan(c.permukaan);
      setIndoor(c.indoor);
      setLampu(c.lampu);
      setAktif(c.aktif);
      setWeekdayOffPeakPrice(String(c.weekdayOffPeakPrice));
      setWeekdayPrimePrice(String(c.weekdayPrimePrice));
      setWeekendPrimePrice(String(c.weekendPrimePrice));
    } else {
      setNama('');
      setPermukaan('hard_court');
      setIndoor(false);
      setLampu(true);
      setAktif(true);
      setWeekdayOffPeakPrice('110000');
      setWeekdayPrimePrice('150000');
      setWeekendPrimePrice('160000');
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/mitra/courts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          venueId,
          courtId: editingCourt?.id,
          nama,
          permukaan,
          indoor,
          lampu,
          aktif,
          weekdayOffPeakPrice: Number(weekdayOffPeakPrice),
          weekdayPrimePrice: Number(weekdayPrimePrice),
          weekendPrimePrice: Number(weekendPrimePrice),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback(data.error ?? 'Gagal menyimpan lapangan.');
      } else {
        setFeedback('Pengaturan lapangan dan tarif berhasil disimpan.');
        onSaved();
      }
    } catch {
      setFeedback('Gagal menghubungi server.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-ink text-[19px] font-bold">Daftar Lapangan</h2>
          <Button type="button" variant="secondary" onClick={() => loadCourt(null)}>
            + Tambah
          </Button>
        </div>

        <div className="mt-4 space-y-2.5">
          {courts.map((court) => {
            const active = editingCourt?.id === court.id;
            return (
              <button
                key={court.id}
                type="button"
                onClick={() => loadCourt(court)}
                className={
                  active
                    ? 'rounded-card-sm border-navy-900 w-full cursor-pointer border bg-sky-100 p-3.5 text-left'
                    : 'rounded-card-sm border-border bg-bg hover:border-navy-600 w-full cursor-pointer border p-3.5 text-left'
                }
              >
                <p className="font-display text-ink text-[15px] font-bold">{court.nama}</p>
                <p className="text-muted mt-0.5 text-[13px]">
                  Off-peak {formatRupiah(court.weekdayOffPeakPrice)} · Prime{' '}
                  {formatRupiah(court.weekdayPrimePrice)}
                </p>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="p-5 lg:col-span-7">
        <h2 className="font-display text-ink text-[19px] font-bold">
          {editingCourt ? `Ubah ${editingCourt.nama}` : 'Tambah Lapangan Baru'}
        </h2>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <Input
            name="court-name"
            label="Nama lapangan"
            required
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Contoh: Lapangan 4 · Hard Court"
          />

          <Select
            name="court-surface"
            label="Permukaan"
            value={permukaan}
            onChange={(e) => setPermukaan(e.target.value as CourtSurface)}
          >
            <option value="hard_court">Hard Court</option>
            <option value="clay">Clay</option>
            <option value="rumput_sintetis">Rumput Sintetis</option>
          </Select>

          <div className="flex flex-wrap gap-6">
            <label className="text-ink flex min-h-[44px] cursor-pointer items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                checked={indoor}
                onChange={(e) => setIndoor(e.target.checked)}
                className="accent-navy-900 h-4 w-4"
              />
              Indoor
            </label>
            <label className="text-ink flex min-h-[44px] cursor-pointer items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                checked={lampu}
                onChange={(e) => setLampu(e.target.checked)}
                className="accent-navy-900 h-4 w-4"
              />
              Lampu malam
            </label>
            <label className="text-ink flex min-h-[44px] cursor-pointer items-center gap-2 text-[14px]">
              <input
                type="checkbox"
                checked={aktif}
                onChange={(e) => setAktif(e.target.checked)}
                className="accent-navy-900 h-4 w-4"
              />
              Lapangan aktif
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              name="price-offpeak"
              label="Weekday Off-Peak (Rp)"
              type="number"
              min={10000}
              required
              value={weekdayOffPeakPrice}
              onChange={(e) => setWeekdayOffPeakPrice(e.target.value)}
            />
            <Input
              name="price-prime"
              label="Weekday Prime ≥16.00 (Rp)"
              type="number"
              min={10000}
              required
              value={weekdayPrimePrice}
              onChange={(e) => setWeekdayPrimePrice(e.target.value)}
            />
            <Input
              name="price-weekend"
              label="Akhir Pekan (Rp)"
              type="number"
              min={10000}
              required
              value={weekendPrimePrice}
              onChange={(e) => setWeekendPrimePrice(e.target.value)}
            />
          </div>

          {feedback ? (
            <p className="rounded-control border-border text-navy-900 border bg-sky-100 px-3 py-2 text-[13px] font-medium">
              {feedback}
            </p>
          ) : null}

          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan Lapangan & Tarif'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

interface VenueProfileProps {
  venue: {
    id: string;
    alamat: string;
    lat: number;
    lng: number;
    jamBuka: number;
    jamTutup: number;
    jamLampu: string | null;
    parkirMobil: number;
    parkirMotor: number;
    parkirCatatan: string | null;
    aturan: string | null;
    kebijakanRefund: string | null;
    batasRescheduleJam: number;
    facilitySlugs: string[];
    photos: Array<{ id: string; url: string; alt: string; kategori: PhotoCategory }>;
  };
  allFacilities: Array<{ slug: string; nama: string }>;
  onSaved: () => void;
}

export function VenueProfileAndPhotosTab({ venue, allFacilities, onSaved }: VenueProfileProps) {
  const [alamat, setAlamat] = useState(venue.alamat);
  const [lat, setLat] = useState(String(venue.lat));
  const [lng, setLng] = useState(String(venue.lng));
  const [jamBuka, setJamBuka] = useState(String(venue.jamBuka));
  const [jamTutup, setJamTutup] = useState(String(venue.jamTutup));
  const [jamLampu, setJamLampu] = useState(venue.jamLampu ?? '');
  const [parkirMobil, setParkirMobil] = useState(String(venue.parkirMobil));
  const [parkirMotor, setParkirMotor] = useState(String(venue.parkirMotor));
  const [parkirCatatan, setParkirCatatan] = useState(venue.parkirCatatan ?? '');
  const [aturan, setAturan] = useState(venue.aturan ?? '');
  const [kebijakanRefund, setKebijakanRefund] = useState(venue.kebijakanRefund ?? '');
  const [batasRescheduleJam, setBatasRescheduleJam] = useState(String(venue.batasRescheduleJam));
  const [facilitySlugs, setFacilitySlugs] = useState<string[]>(venue.facilitySlugs);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [photoKategori, setPhotoKategori] = useState<PhotoCategory>('lapangan');
  const [photoAlt, setPhotoAlt] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  function toggleFacility(slug: string) {
    setFacilitySlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      const res = await fetch('/api/mitra/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          venueId: venue.id,
          alamat,
          lat: Number(lat),
          lng: Number(lng),
          jamBuka: Number(jamBuka),
          jamTutup: Number(jamTutup),
          jamLampu,
          parkirMobil: Number(parkirMobil),
          parkirMotor: Number(parkirMotor),
          parkirCatatan,
          aturan,
          kebijakanRefund,
          batasRescheduleJam: Number(batasRescheduleJam),
          facilitySlugs,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setProfileMsg(data.error ?? 'Gagal menyimpan profil.');
      } else {
        setProfileMsg('Profil venue dan fasilitas berhasil diperbarui.');
        onSaved();
      }
    } catch {
      setProfileMsg('Gagal menghubungi server.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleUploadPhoto(e: FormEvent) {
    e.preventDefault();
    if (!photoFile) {
      setPhotoMsg('Pilih file gambar terlebih dahulu.');
      return;
    }
    setUploading(true);
    setPhotoMsg(null);
    try {
      const fd = new FormData();
      fd.set('venueId', venue.id);
      fd.set('kategori', photoKategori);
      fd.set('alt', photoAlt || `Foto ${photoKategori}`);
      fd.set('file', photoFile);

      const res = await fetch('/api/mitra/photos', { method: 'POST', body: fd });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPhotoMsg(data.error ?? 'Gagal mengunggah foto.');
      } else {
        setPhotoAlt('');
        setPhotoFile(null);
        setPhotoMsg('Foto berhasil diunggah.');
        onSaved();
      }
    } catch {
      setPhotoMsg('Gagal menghubungi server.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeletePhoto(photoId: string) {
    await fetch(`/api/mitra/photos?id=${encodeURIComponent(photoId)}`, { method: 'DELETE' });
    onSaved();
  }

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-ink text-[19px] font-bold">
          Profil Venue &amp; Fasilitas
        </h2>
        <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
          <Input
            name="prof-alamat"
            label="Alamat lengkap"
            required
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
          />

          <div className="grid gap-3 sm:grid-cols-4">
            <Input
              name="prof-lat"
              label="Latitude"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
            />
            <Input
              name="prof-lng"
              label="Longitude"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
            />
            <Input
              name="prof-buka"
              label="Jam buka (WIB)"
              type="number"
              min={5}
              max={12}
              value={jamBuka}
              onChange={(e) => setJamBuka(e.target.value)}
            />
            <Input
              name="prof-tutup"
              label="Jam tutup (WIB)"
              type="number"
              min={15}
              max={23}
              value={jamTutup}
              onChange={(e) => setJamTutup(e.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              name="prof-mobil"
              label="Kapasitas parkir mobil"
              type="number"
              min={0}
              value={parkirMobil}
              onChange={(e) => setParkirMobil(e.target.value)}
            />
            <Input
              name="prof-motor"
              label="Kapasitas parkir motor"
              type="number"
              min={0}
              value={parkirMotor}
              onChange={(e) => setParkirMotor(e.target.value)}
            />
            <Input
              name="prof-lampu"
              label="Jam lampu menyala"
              value={jamLampu}
              onChange={(e) => setJamLampu(e.target.value)}
            />
          </div>

          <Input
            name="prof-parkir-note"
            label="Catatan parkir"
            value={parkirCatatan}
            onChange={(e) => setParkirCatatan(e.target.value)}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prof-aturan" className="text-ink text-[13px] font-semibold">
                Aturan venue (satu baris per poin)
              </label>
              <textarea
                id="prof-aturan"
                rows={4}
                value={aturan}
                onChange={(e) => setAturan(e.target.value)}
                className="rounded-control border-border-strong bg-surface text-ink border p-3 text-[14px]"
              />
            </div>

            <div className="space-y-3">
              <Input
                name="prof-reschedule"
                label="Batas reschedule (jam sebelum main)"
                type="number"
                min={0}
                value={batasRescheduleJam}
                onChange={(e) => setBatasRescheduleJam(e.target.value)}
              />
              <Input
                name="prof-refund"
                label="Kebijakan refund venue"
                value={kebijakanRefund}
                onChange={(e) => setKebijakanRefund(e.target.value)}
              />
            </div>
          </div>

          <div>
            <p className="text-ink text-[13px] font-semibold">Fasilitas tersedia</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
              {allFacilities.map((fac) => (
                <label
                  key={fac.slug}
                  className="rounded-control border-border bg-bg text-ink flex min-h-[44px] cursor-pointer items-center gap-2 border px-3 text-[13px]"
                >
                  <input
                    type="checkbox"
                    checked={facilitySlugs.includes(fac.slug)}
                    onChange={() => toggleFacility(fac.slug)}
                    className="accent-navy-900 h-4 w-4"
                  />
                  <span>{fac.nama}</span>
                </label>
              ))}
            </div>
          </div>

          {profileMsg ? (
            <p className="rounded-control border-border text-navy-900 border bg-sky-100 px-3 py-2 text-[13px] font-medium">
              {profileMsg}
            </p>
          ) : null}

          <Button type="submit" variant="primary" disabled={savingProfile}>
            {savingProfile ? 'Menyimpan...' : 'Simpan Profil Venue'}
          </Button>
        </form>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-ink text-[19px] font-bold">
          Foto Venue ({venue.photos.length})
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {venue.photos.map((photo) => (
            <div
              key={photo.id}
              className="rounded-card-sm border-border bg-bg overflow-hidden border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={photo.alt} className="h-32 w-full object-cover" />
              <div className="flex items-center justify-between gap-2 p-2.5">
                <div className="min-w-0">
                  <p className="text-ink text-[12px] font-bold">
                    {formatPhotoCategoryLabel(photo.kategori)}
                  </p>
                  <p className="text-muted truncate text-[12px]">{photo.alt}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeletePhoto(photo.id)}
                  className="rounded-control text-danger hover:bg-danger-bg min-h-[44px] cursor-pointer px-2.5 text-[12px] font-semibold"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleUploadPhoto}
          className="border-border mt-6 grid gap-3 border-t pt-5 sm:grid-cols-4 sm:items-end"
        >
          <Select
            name="photo-kategori"
            label="Kategori foto"
            value={photoKategori}
            onChange={(e) => setPhotoKategori(e.target.value as PhotoCategory)}
          >
            <option value="lapangan">Lapangan</option>
            <option value="parkir">Area Parkir</option>
            <option value="ruang_ganti">Ruang Ganti</option>
            <option value="lainnya">Lainnya</option>
          </Select>

          <Input
            name="photo-alt"
            label="Deskripsi foto (alt)"
            value={photoAlt}
            onChange={(e) => setPhotoAlt(e.target.value)}
            placeholder="Contoh: Lapangan 1 malam hari"
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="photo-file" className="text-ink text-[13px] font-semibold">
              File foto (PNG/JPG/WebP)
            </label>
            <input
              id="photo-file"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              className="rounded-control border-border-strong bg-surface text-ink min-h-[44px] border p-2 text-[13px]"
            />
          </div>

          <Button type="submit" variant="primary" disabled={uploading}>
            {uploading ? 'Mengunggah...' : 'Unggah Foto'}
          </Button>
        </form>

        {photoMsg ? <p className="mt-3 text-[13px] font-medium text-blue-600">{photoMsg}</p> : null}
      </Card>
    </div>
  );
}

export function PaymentsAndPayoutsTab({
  venueId,
  komisiPersen,
  recentBookings,
  payouts,
  onRequested,
}: {
  venueId: string;
  komisiPersen: number;
  recentBookings: Array<{
    id: string;
    kode: string;
    tanggal: string;
    pemesanNama: string;
    hours: number[];
    total: number;
    status: string;
    sumber: string;
    paymentMethod: string;
    paymentStatus: string;
  }>;
  payouts: Array<{
    id: string;
    periode: string;
    jumlah: number;
    status: string;
  }>;
  onRequested: () => void;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleRequestPayout() {
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch('/api/mitra/payouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ venueId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg(data.error ?? 'Gagal mengajukan pencairan.');
      } else {
        setMsg('Permintaan pencairan berhasil dibuat.');
        onRequested();
      }
    } catch {
      setMsg('Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-ink text-[19px] font-bold">Pencairan Dana Venue</h2>
            <p className="text-muted text-[13px]">
              Skema komisi LP Tennis: {komisiPersen}% dari transaksi online lunas.
            </p>
          </div>
          <Button type="button" variant="primary" disabled={loading} onClick={handleRequestPayout}>
            {loading ? 'Memproses...' : 'Ajukan Pencairan Saldo Online'}
          </Button>
        </div>

        {msg ? <p className="mt-3 text-[13px] font-medium text-blue-600">{msg}</p> : null}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[14px]">
            <thead>
              <tr className="border-border text-muted border-b text-[12px] uppercase">
                <th className="py-2.5 pr-4">Periode</th>
                <th className="py-2.5 pr-4">Jumlah Bersih</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {payouts.length === 0 ? (
                <tr>
                  <td colSpan={3} className="text-muted py-4">
                    Belum ada riwayat pencairan.
                  </td>
                </tr>
              ) : (
                payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="text-ink py-3 pr-4 font-medium">{p.periode}</td>
                    <td className="text-ink py-3 pr-4 font-bold">{formatRupiah(p.jumlah)}</td>
                    <td className="py-3">
                      <span className="rounded-pill bg-bg text-ink px-2.5 py-1 text-[12px] font-semibold uppercase">
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-ink text-[19px] font-bold">Riwayat Transaksi Terbaru</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-[14px]">
            <thead>
              <tr className="border-border text-muted border-b text-[12px] uppercase">
                <th className="py-2.5 pr-4">Kode</th>
                <th className="py-2.5 pr-4">Tanggal &amp; Jam</th>
                <th className="py-2.5 pr-4">Pemesan</th>
                <th className="py-2.5 pr-4">Metode</th>
                <th className="py-2.5 pr-4">Total</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {recentBookings.map((b) => (
                <tr key={b.id}>
                  <td className="text-ink py-3 pr-4 font-mono text-[13px] font-bold">{b.kode}</td>
                  <td className="text-muted py-3 pr-4">
                    {b.tanggal} ({b.hours.map(formatJam).join(', ')})
                  </td>
                  <td className="text-ink py-3 pr-4">{b.pemesanNama}</td>
                  <td className="text-muted py-3 pr-4 uppercase">{b.paymentMethod}</td>
                  <td className="text-ink py-3 pr-4 font-bold">{formatRupiah(b.total)}</td>
                  <td className="text-ink py-3 text-[12px] font-semibold uppercase">
                    {b.paymentStatus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
