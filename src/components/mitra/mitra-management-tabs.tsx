'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { runAction, showToast } from '@/components/ui/toast';
import { cn, formatJam, formatRupiah } from '@/lib/format';
import { formatPhotoCategoryLabel, formatSurfaceLabel, summarizeCourtPrices } from '@/lib/pricing';
import type { CourtRecord, CourtSurface, PhotoCategory, VenueRecord } from '@/lib/store';
import { paymentMethodLabel } from '@/lib/store/booking';
import {
  addVenuePhoto,
  dataUrlByteSize,
  MAX_PHOTO_BYTES,
  payoutStatusLabel,
  removeVenuePhoto,
  requestPayout,
  saveCourt,
  saveVenueProfile,
  type MitraBookingRow,
  type PayoutRow,
} from '@/lib/store/mitra';
import { errorMessage } from '@/lib/store/errors';

function Feedback({ message, tone }: { message: string | null; tone: 'ok' | 'error' }) {
  if (!message) return null;
  return (
    <p
      role={tone === 'error' ? 'alert' : undefined}
      className={cn(
        'rounded-control border px-3 py-2 text-[13px] font-medium',
        tone === 'error'
          ? 'border-danger-border bg-danger-bg text-danger'
          : 'border-border text-navy-900 bg-sky-100',
      )}
    >
      {message}
    </p>
  );
}

interface CourtForm {
  id: string | null;
  nama: string;
  permukaan: CourtSurface;
  indoor: boolean;
  lampu: boolean;
  aktif: boolean;
  offPeak: string;
  prime: string;
}

function toForm(court: CourtRecord | null): CourtForm {
  if (!court) {
    return {
      id: null,
      nama: '',
      permukaan: 'hard_court',
      indoor: false,
      lampu: true,
      aktif: true,
      offPeak: '100000',
      prime: '150000',
    };
  }
  const { offPeak, prime } = summarizeCourtPrices(court.priceRules);
  return {
    id: court.id,
    nama: court.nama,
    permukaan: court.permukaan ?? 'hard_court',
    indoor: court.indoor,
    lampu: court.lampu,
    aktif: court.aktif,
    offPeak: String(offPeak),
    prime: String(prime),
  };
}

export function CourtsAndPricingTab({ userId, venue }: { userId: string; venue: VenueRecord }) {
  const [form, setForm] = useState<CourtForm>(() => toForm(venue.courts[0] ?? null));
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof CourtForm>(key: K, value: CourtForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const saved = saveCourt(userId, venue.id, {
        courtId: form.id,
        nama: form.nama,
        permukaan: form.permukaan,
        indoor: form.indoor,
        lampu: form.lampu,
        aktif: form.aktif,
        offPeak: Number(form.offPeak),
        prime: Number(form.prime),
      });
      setForm(toForm(saved));
      showToast('Lapangan dan tarif tersimpan. Harga baru langsung tampil di halaman venue.');
    } catch (err) {
      setError(errorMessage(err, 'Gagal menyimpan lapangan.'));
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="p-5 lg:col-span-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-ink text-[19px] font-bold">Daftar lapangan</h2>
          <Button type="button" variant="secondary" onClick={() => setForm(toForm(null))}>
            + Tambah
          </Button>
        </div>
        <div className="mt-4 space-y-2.5">
          {venue.courts.map((court) => {
            const active = form.id === court.id;
            const prices = summarizeCourtPrices(court.priceRules);
            return (
              <button
                key={court.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setForm(toForm(court));
                  setError(null);
                }}
                className={cn(
                  'rounded-card-sm w-full cursor-pointer border p-3.5 text-left',
                  active
                    ? 'border-navy-900 bg-sky-100'
                    : 'border-border bg-bg hover:border-navy-600',
                )}
              >
                <p className="font-display text-ink flex items-center justify-between gap-2 text-[15px] font-bold">
                  {court.nama}
                  {!court.aktif ? (
                    <span className="rounded-pill bg-danger-bg text-danger px-2 py-0.5 text-[11px]">
                      Nonaktif
                    </span>
                  ) : null}
                </p>
                <p className="text-muted mt-0.5 text-[13px]">
                  {formatSurfaceLabel(court.permukaan)} · {court.indoor ? 'Indoor' : 'Outdoor'}
                </p>
                <p className="text-muted text-[13px]">
                  Off-peak {formatRupiah(prices.offPeak)} · Prime {formatRupiah(prices.prime)}
                </p>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="p-5 lg:col-span-7">
        <h2 className="font-display text-ink text-[19px] font-bold">
          {form.id ? `Ubah ${form.nama || 'lapangan'}` : 'Tambah lapangan baru'}
        </h2>
        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <Input
            name="court-name"
            label="Nama lapangan"
            required
            value={form.nama}
            onChange={(e) => update('nama', e.target.value)}
            placeholder="Contoh: Lapangan 4"
          />
          <Select
            name="court-surface"
            label="Permukaan"
            value={form.permukaan}
            onChange={(e) => update('permukaan', e.target.value as CourtSurface)}
          >
            <option value="hard_court">Hard Court</option>
            <option value="clay">Clay</option>
            <option value="rumput_sintetis">Rumput Sintetis</option>
          </Select>
          <div className="flex flex-wrap gap-x-6">
            {(
              [
                ['indoor', 'Indoor'],
                ['lampu', 'Lampu malam'],
                ['aktif', 'Lapangan aktif'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="text-ink flex min-h-[44px] cursor-pointer items-center gap-2 text-[14px]"
              >
                <input
                  type="checkbox"
                  checked={form[key]}
                  onChange={(e) => update(key, e.target.checked)}
                  className="accent-navy-900 h-4 w-4"
                />
                {label}
              </label>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              name="price-offpeak"
              label="Tarif off-peak per jam (Rp)"
              type="number"
              min={10000}
              step={5000}
              required
              value={form.offPeak}
              onChange={(e) => update('offPeak', e.target.value)}
              helperText="Hari kerja sebelum 16.00, akhir pekan 10.00–16.00"
            />
            <Input
              name="price-prime"
              label="Tarif prime time per jam (Rp)"
              type="number"
              min={10000}
              step={5000}
              required
              value={form.prime}
              onChange={(e) => update('prime', e.target.value)}
              helperText="Mulai 16.00, dan pagi akhir pekan"
            />
          </div>
          <Feedback message={error} tone="error" />
          <Button type="submit" variant="primary">
            Simpan lapangan &amp; tarif
          </Button>
        </form>
      </Card>
    </div>
  );
}

const PHOTO_MAX_WIDTH = 1280;

/** Perkecil foto di browser supaya muat di localStorage. */
async function compressImage(file: File): Promise<string> {
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
    img.src = source;
  });
  let smallest = Infinity;
  for (const [width, quality] of [
    [PHOTO_MAX_WIDTH, 0.8],
    [960, 0.7],
    [720, 0.6],
    [560, 0.55],
  ] as const) {
    const scale = Math.min(1, width / image.width);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const size = dataUrlByteSize(dataUrl) ?? Infinity;
    if (size <= MAX_PHOTO_BYTES) return dataUrl;
    smallest = Math.min(smallest, size);
  }
  throw new Error(
    `Foto masih ${Math.ceil(smallest / 1024)} KB setelah dikompres, batasnya ${MAX_PHOTO_BYTES / 1024} KB. Pakai foto yang lebih kecil atau potong dulu.`,
  );
}

export function VenueProfileAndPhotosTab({
  userId,
  venue,
  allFacilities,
}: {
  userId: string;
  venue: VenueRecord;
  allFacilities: Array<{ slug: string; nama: string }>;
}) {
  const [alamat, setAlamat] = useState(venue.alamat);
  const [jamBuka, setJamBuka] = useState(String(venue.jamBuka ?? 6));
  const [jamTutup, setJamTutup] = useState(String(venue.jamTutup ?? 22));
  const [jamLampu, setJamLampu] = useState(venue.jamLampu ?? '');
  const [parkirMobil, setParkirMobil] = useState(String(venue.parkirMobil));
  const [parkirMotor, setParkirMotor] = useState(String(venue.parkirMotor));
  const [parkirCatatan, setParkirCatatan] = useState(venue.parkirCatatan ?? '');
  const [aturan, setAturan] = useState(venue.aturan.join('\n'));
  const [kebijakanRefund, setKebijakanRefund] = useState(venue.kebijakanRefund ?? '');
  const [batasRescheduleJam, setBatasRescheduleJam] = useState(String(venue.batasRescheduleJam));
  const [facilities, setFacilities] = useState<string[]>(venue.facilities);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [photoKategori, setPhotoKategori] = useState<PhotoCategory>('lapangan');
  const [photoAlt, setPhotoAlt] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0);

  function toggleFacility(slug: string) {
    setFacilities((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  }

  function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileError(null);
    try {
      saveVenueProfile(userId, venue.id, {
        alamat,
        jamBuka: Number(jamBuka),
        jamTutup: Number(jamTutup),
        jamLampu,
        parkirMobil: Number(parkirMobil),
        parkirMotor: Number(parkirMotor),
        parkirCatatan,
        aturan: aturan.split('\n'),
        kebijakanRefund,
        batasRescheduleJam: Number(batasRescheduleJam),
        facilities,
      });
      showToast('Profil venue tersimpan dan langsung tampil di halaman venue.');
    } catch (err) {
      setProfileError(errorMessage(err, 'Gagal menyimpan profil.'));
    }
  }

  async function handleUploadPhoto(e: FormEvent) {
    e.preventDefault();
    setPhotoError(null);
    if (!photoFile) {
      setPhotoError('Pilih file gambar terlebih dahulu.');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await compressImage(photoFile);
      addVenuePhoto(userId, venue.id, {
        kategori: photoKategori,
        alt: photoAlt || `${formatPhotoCategoryLabel(photoKategori)} ${venue.nama}`,
        dataUrl,
      });
      setPhotoAlt('');
      setPhotoFile(null);
      setFileInputKey((k) => k + 1);
      showToast('Foto ditambahkan (disimpan di browser ini).');
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal menambah foto.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-ink text-[19px] font-bold">
          Profil venue &amp; fasilitas
        </h2>
        <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
          <Input
            name="prof-alamat"
            label="Alamat lengkap"
            required
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              name="prof-buka"
              label="Jam buka (WIB)"
              type="number"
              min={0}
              max={22}
              value={jamBuka}
              onChange={(e) => setJamBuka(e.target.value)}
            />
            <Input
              name="prof-tutup"
              label="Jam tutup (WIB)"
              type="number"
              min={2}
              max={24}
              value={jamTutup}
              onChange={(e) => setJamTutup(e.target.value)}
            />
            <Input
              name="prof-lampu"
              label="Jam lampu menyala"
              value={jamLampu}
              onChange={(e) => setJamLampu(e.target.value)}
              placeholder="Contoh: 17.30–22.00"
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
              name="prof-parkir-note"
              label="Catatan parkir"
              value={parkirCatatan}
              onChange={(e) => setParkirCatatan(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="prof-aturan" className="text-ink text-[13px] font-semibold">
                Aturan venue (satu baris per poin)
              </label>
              <textarea
                id="prof-aturan"
                rows={5}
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
                max={168}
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
          <fieldset>
            <legend className="text-ink text-[13px] font-semibold">Fasilitas tersedia</legend>
            <div className="mt-2 grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
              {allFacilities.map((fac) => (
                <label
                  key={fac.slug}
                  className="rounded-control border-border bg-bg text-ink flex min-h-[44px] cursor-pointer items-center gap-2 border px-3 text-[13px]"
                >
                  <input
                    type="checkbox"
                    checked={facilities.includes(fac.slug)}
                    onChange={() => toggleFacility(fac.slug)}
                    className="accent-navy-900 h-4 w-4"
                  />
                  <span>{fac.nama}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <Feedback message={profileError} tone="error" />
          <Button type="submit" variant="primary">
            Simpan profil venue
          </Button>
        </form>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-ink text-[19px] font-bold">
          Foto venue ({venue.photos.length})
        </h2>
        {venue.photos.length === 0 ? (
          <p className="text-muted mt-2 text-[14px]">
            Belum ada foto. Halaman venue memakai ilustrasi lapangan sampai foto ditambahkan.
          </p>
        ) : (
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
                    onClick={() =>
                      runAction(() => removeVenuePhoto(userId, venue.id, photo.id), 'Foto dihapus.')
                    }
                    aria-label={`Hapus foto ${photo.alt}`}
                    className="rounded-control text-danger hover:bg-danger-bg min-h-[44px] cursor-pointer px-2.5 text-[12px] font-semibold"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleUploadPhoto}
          className="border-border mt-6 grid gap-3 border-t pt-5 sm:grid-cols-2 sm:items-end lg:grid-cols-4"
        >
          <Select
            name="photo-kategori"
            label="Kategori foto"
            value={photoKategori}
            onChange={(e) => setPhotoKategori(e.target.value as PhotoCategory)}
          >
            <option value="lapangan">Lapangan</option>
            <option value="parkir">Area parkir</option>
            <option value="ruang_ganti">Ruang ganti</option>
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
              key={fileInputKey}
              id="photo-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              className="rounded-control border-border-strong bg-surface text-ink min-h-[44px] border p-2 text-[13px]"
            />
          </div>
          <Button type="submit" variant="primary" disabled={uploading}>
            {uploading ? 'Memproses...' : 'Tambah foto'}
          </Button>
        </form>
        <p className="text-muted mt-2 text-[12px]">
          Mode demo: foto diperkecil lalu disimpan di browser ini saja, tidak diunggah ke server.
        </p>
        <div className="mt-2">
          <Feedback message={photoError} tone="error" />
        </div>
      </Card>
    </div>
  );
}

const PAYOUT_CHIP: Record<PayoutRow['status'], string> = {
  menunggu: 'bg-bg text-ink',
  diproses: 'bg-slot-prime text-ink',
  dicairkan: 'bg-success-bg text-success',
};

export function PaymentsAndPayoutsTab({
  userId,
  venue,
  bookings,
  payouts,
  todayStr,
}: {
  userId: string;
  venue: VenueRecord;
  bookings: MitraBookingRow[];
  payouts: PayoutRow[];
  todayStr: string;
}) {
  const paid = bookings.filter((b) => b.status === 'lunas' || b.status === 'selesai');
  const online = paid.filter((b) => b.metodeBayar !== 'tunai');
  const tunai = paid.filter((b) => b.metodeBayar === 'tunai');

  function handleRequest(row: PayoutRow) {
    try {
      requestPayout(userId, venue.id, row.id);
      showToast(`Pencairan ${formatRupiah(row.bersih)} diajukan (simulasi).`);
    } catch (err) {
      showToast(errorMessage(err, 'Gagal mengajukan pencairan.'), 'danger');
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Card size="sm" className="p-4">
          <p className="text-muted text-[13px] font-medium">Pembayaran online lunas</p>
          <p className="font-display text-ink mt-1 text-[22px] font-extrabold">
            {formatRupiah(online.reduce((s, b) => s + b.total, 0))}
          </p>
          <p className="text-muted text-[12px]">{online.length} transaksi</p>
        </Card>
        <Card size="sm" className="p-4">
          <p className="text-muted text-[13px] font-medium">Tunai di venue</p>
          <p className="font-display text-ink mt-1 text-[22px] font-extrabold">
            {formatRupiah(tunai.reduce((s, b) => s + b.total, 0))}
          </p>
          <p className="text-muted text-[12px]">{tunai.length} walk-in, tidak lewat pencairan</p>
        </Card>
        <Card size="sm" className="p-4">
          <p className="text-muted text-[13px] font-medium">Skema biaya</p>
          <p className="font-display text-ink mt-1 text-[22px] font-extrabold">
            {venue.skemaBiaya === 'komisi' ? `Komisi ${venue.komisiPersen}%` : 'Tanpa komisi'}
          </p>
          <p className="text-muted text-[12px]">Dari pembayaran online</p>
        </Card>
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-ink text-[19px] font-bold">Pencairan per minggu</h2>
        <p className="text-muted text-[13px]">
          Dihitung otomatis dari booking online yang lunas, dikurangi komisi LP Tennis. Mode demo:
          tidak ada transfer sungguhan.
        </p>
        <div className="relative mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[14px]">
            <thead>
              <tr className="border-border text-muted border-b text-[12px] uppercase">
                <th className="py-2.5 pr-4">Periode</th>
                <th className="py-2.5 pr-4">Transaksi</th>
                <th className="py-2.5 pr-4">Kotor</th>
                <th className="py-2.5 pr-4">Komisi</th>
                <th className="py-2.5 pr-4">Bersih</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {payouts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-muted py-4">
                    Belum ada pembayaran online yang lunas.
                  </td>
                </tr>
              ) : (
                payouts.map((p) => {
                  const ongoing = p.periodeSelesai >= todayStr;
                  return (
                    <tr key={p.id}>
                      <td className="text-ink py-3 pr-4 font-medium whitespace-nowrap">
                        {p.periodeMulai} s/d {p.periodeSelesai}
                      </td>
                      <td className="text-muted py-3 pr-4">{p.jumlahTransaksi}</td>
                      <td className="text-ink py-3 pr-4">{formatRupiah(p.kotor)}</td>
                      <td className="text-muted py-3 pr-4">−{formatRupiah(p.komisi)}</td>
                      <td className="text-ink py-3 pr-4 font-bold">{formatRupiah(p.bersih)}</td>
                      <td className="py-3">
                        {p.status === 'menunggu' ? (
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => handleRequest(p)}
                          >
                            Ajukan pencairan
                          </Button>
                        ) : (
                          <span
                            className={cn(
                              'rounded-pill px-2.5 py-1 text-[12px] font-semibold',
                              PAYOUT_CHIP[p.status],
                            )}
                          >
                            {payoutStatusLabel(p.status)}
                          </span>
                        )}
                        {ongoing && p.status === 'menunggu' ? (
                          <p className="text-muted mt-1 text-[11px]">Periode masih berjalan</p>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="font-display text-ink text-[19px] font-bold">Riwayat transaksi lunas</h2>
        <div className="relative mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[14px]">
            <thead>
              <tr className="border-border text-muted border-b text-[12px] uppercase">
                <th className="py-2.5 pr-4">Kode</th>
                <th className="py-2.5 pr-4">Tanggal &amp; jam</th>
                <th className="py-2.5 pr-4">Pemesan</th>
                <th className="py-2.5 pr-4">Metode</th>
                <th className="py-2.5">Total</th>
              </tr>
            </thead>
            <tbody className="divide-border divide-y">
              {paid.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-muted py-4">
                    Belum ada transaksi lunas.
                  </td>
                </tr>
              ) : (
                paid.map((b) => (
                  <tr key={b.kode}>
                    <td className="text-ink py-3 pr-4 font-mono text-[13px] font-bold">{b.kode}</td>
                    <td className="text-muted py-3 pr-4">
                      {b.tanggal} ({b.hours.map(formatJam).join(', ')})
                    </td>
                    <td className="text-ink py-3 pr-4">{b.pemesanNama}</td>
                    <td className="text-muted py-3 pr-4">{paymentMethodLabel(b.metodeBayar)}</td>
                    <td className="text-ink py-3 font-bold">{formatRupiah(b.total)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
