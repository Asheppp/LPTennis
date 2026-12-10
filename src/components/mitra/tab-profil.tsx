'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { showToast } from '@/components/ui/toast';
import type { FasilitasItem, FotoItem, ProfilVenue } from '@/lib/mitra/data';
import {
  hapusFotoAction,
  simpanFasilitasAction,
  simpanProfilAction,
  ubahUrutanFotoAction,
  unggahFotoAction,
} from '@/app/mitra/actions';

const KATEGORI_FOTO = [
  { id: 'lapangan', label: 'Lapangan' },
  { id: 'parkir', label: 'Parkir' },
  { id: 'ruang_ganti', label: 'Ruang ganti' },
  { id: 'lainnya', label: 'Lainnya' },
];

export interface PropsTabProfil {
  profil: ProfilVenue;
  fasilitas: FasilitasItem[];
}

export function TabProfil({ profil, fasilitas }: PropsTabProfil) {
  const router = useRouter();

  return (
    <div className="space-y-5">
      <FormProfilMitan profil={profil} onSukses={() => router.refresh()} />

      <FormFasilitas
        venueId={profil.id}
        semua={fasilitas}
        terpilih={profil.fasilitas}
        onSukses={() => router.refresh()}
      />

      <KelolaFoto profil={profil} onSukses={() => router.refresh()} />
    </div>
  );
}

function FormProfilMitan({ profil, onSukses }: { profil: ProfilVenue; onSukses: () => void }) {
  const [form, setForm] = useState({
    nama: profil.nama,
    kecamatan: profil.kecamatan,
    alamat: profil.alamat,
    kodePos: profil.kodePos ?? '',
    lat: String(profil.lat),
    lng: String(profil.lng),
    jamBuka: String(profil.jamBuka ?? 6),
    jamTutup: String(profil.jamTutup ?? 22),
    jamLampu: profil.jamLampu ?? '',
    parkirMobil: String(profil.parkirMobil),
    parkirMotor: String(profil.parkirMotor),
    parkirCatatan: profil.parkirCatatan ?? '',
    aturan: profil.aturan.join('\n'),
    catatan: profil.catatan ?? '',
    batasRescheduleJam: String(profil.batasRescheduleJam),
    kebijakanRefund: profil.kebijakanRefund ?? '',
    waBooking: profil.waBooking ?? '',
  });
  const [mengirim, setMengirim] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function ubah<K extends keyof typeof form>(kunci: K, nilai: string) {
    setForm((f) => ({ ...f, [kunci]: nilai }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMengirim(true);
    const hasil = await simpanProfilAction({
      venueId: profil.id,
      nama: form.nama,
      kecamatan: form.kecamatan,
      alamat: form.alamat,
      kodePos: form.kodePos,
      lat: Number(form.lat),
      lng: Number(form.lng),
      jamBuka: Number(form.jamBuka),
      jamTutup: Number(form.jamTutup),
      jamLampu: form.jamLampu,
      parkirMobil: Number(form.parkirMobil),
      parkirMotor: Number(form.parkirMotor),
      parkirCatatan: form.parkirCatatan,
      aturan: form.aturan,
      catatan: form.catatan,
      batasRescheduleJam: Number(form.batasRescheduleJam),
      kebijakanRefund: form.kebijakanRefund,
      waBooking: form.waBooking,
    });
    setMengirim(false);
    if (!hasil.ok) {
      setError(hasil.pesan);
      return;
    }
    showToast('Profil venue disimpan.', 'success');
    onSukses();
  }

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="font-display text-ink text-[20px] font-bold">Profil venue</h2>
      <p className="text-muted text-[13px]">
        Informasi ini tampil di halaman publik venue. Perubahan langsung terlihat setelah disimpan.
      </p>

      <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
        <Input
          name="nama-venue"
          label="Nama venue"
          value={form.nama}
          onChange={(e) => ubah('nama', e.target.value)}
        />
        <Input
          name="kecamatan"
          label="Kecamatan"
          value={form.kecamatan}
          onChange={(e) => ubah('kecamatan', e.target.value)}
        />
        <div className="sm:col-span-2">
          <Input
            name="alamat"
            label="Alamat"
            value={form.alamat}
            onChange={(e) => ubah('alamat', e.target.value)}
          />
        </div>
        <Input
          name="kode-pos"
          label="Kode pos"
          value={form.kodePos}
          onChange={(e) => ubah('kodePos', e.target.value)}
        />
        <Input
          name="wa-booking"
          label="Nomor WhatsApp venue"
          inputMode="tel"
          value={form.waBooking}
          onChange={(e) => ubah('waBooking', e.target.value)}
          placeholder="Contoh: 62812..."
        />
        <Input
          name="lat"
          label="Latitude"
          inputMode="decimal"
          value={form.lat}
          onChange={(e) => ubah('lat', e.target.value)}
        />
        <Input
          name="lng"
          label="Longitude"
          inputMode="decimal"
          value={form.lng}
          onChange={(e) => ubah('lng', e.target.value)}
        />
        <Input
          name="jam-buka"
          label="Jam buka (0–23)"
          type="number"
          min={0}
          max={23}
          value={form.jamBuka}
          onChange={(e) => ubah('jamBuka', e.target.value)}
        />
        <Input
          name="jam-tutup"
          label="Jam tutup (1–24)"
          type="number"
          min={1}
          max={24}
          value={form.jamTutup}
          onChange={(e) => ubah('jamTutup', e.target.value)}
        />
        <Input
          name="jam-lampu"
          label="Jam lampu"
          value={form.jamLampu}
          onChange={(e) => ubah('jamLampu', e.target.value)}
          placeholder="Contoh: 18.00–22.00"
        />
        <Input
          name="parkir-mobil"
          label="Kapasitas parkir mobil"
          type="number"
          min={0}
          value={form.parkirMobil}
          onChange={(e) => ubah('parkirMobil', e.target.value)}
        />
        <Input
          name="parkir-motor"
          label="Kapasitas parkir motor"
          type="number"
          min={0}
          value={form.parkirMotor}
          onChange={(e) => ubah('parkirMotor', e.target.value)}
        />
        <div className="sm:col-span-2">
          <Input
            name="parkir-catatan"
            label="Catatan parkir"
            value={form.parkirCatatan}
            onChange={(e) => ubah('parkirCatatan', e.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="aturan" className="text-ink text-[13px] font-semibold">
            Aturan venue (satu per baris)
          </label>
          <textarea
            id="aturan"
            rows={4}
            value={form.aturan}
            onChange={(e) => ubah('aturan', e.target.value)}
            className="rounded-control border-border-strong bg-surface text-ink mt-1.5 w-full border px-3.5 py-2.5 text-[15px]"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="catatan-venue" className="text-ink text-[13px] font-semibold">
            Catatan tambahan
          </label>
          <textarea
            id="catatan-venue"
            rows={3}
            value={form.catatan}
            onChange={(e) => ubah('catatan', e.target.value)}
            className="rounded-control border-border-strong bg-surface text-ink mt-1.5 w-full border px-3.5 py-2.5 text-[15px]"
          />
        </div>
        <Input
          name="batas-reschedule"
          label="Batas reschedule (jam sebelum main)"
          type="number"
          min={0}
          max={168}
          value={form.batasRescheduleJam}
          onChange={(e) => ubah('batasRescheduleJam', e.target.value)}
        />
        <div className="sm:col-span-2">
          <Input
            name="kebijakan-refund"
            label="Kebijakan pembatalan / refund"
            value={form.kebijakanRefund}
            onChange={(e) => ubah('kebijakanRefund', e.target.value)}
          />
        </div>

        {profil.status !== 'terverifikasi' ? (
          <p className="text-muted text-[12px] sm:col-span-2">
            Status venue: <strong>{profil.status}</strong>. Verifikasi dilakukan admin LP Tennis.
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="text-danger text-[13px] font-medium sm:col-span-2">
            {error}
          </p>
        ) : null}
        <div className="sm:col-span-2">
          <Button type="submit" variant="primary" disabled={mengirim}>
            {mengirim ? 'Menyimpan...' : 'Simpan profil'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function FormFasilitas({
  venueId,
  semua,
  terpilih,
  onSukses,
}: {
  venueId: string;
  semua: FasilitasItem[];
  terpilih: string[];
  onSukses: () => void;
}) {
  const [pilihan, setPilihan] = useState<string[]>(terpilih);
  const [mengirim, setMengirim] = useState(false);

  function toggle(slug: string) {
    setPilihan((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMengirim(true);
    const hasil = await simpanFasilitasAction(venueId, pilihan);
    setMengirim(false);
    if (!hasil.ok) {
      showToast(hasil.pesan, 'danger');
      return;
    }
    showToast('Fasilitas disimpan.', 'success');
    onSukses();
  }

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="font-display text-ink text-[20px] font-bold">Fasilitas</h2>
      <p className="text-muted text-[13px]">Pilih fasilitas yang tersedia di venue.</p>
      <form onSubmit={handleSubmit} className="mt-3">
        <div className="flex flex-wrap gap-2">
          {semua.map((f) => {
            const aktif = pilihan.includes(f.slug);
            return (
              <button
                key={f.slug}
                type="button"
                aria-pressed={aktif}
                onClick={() => toggle(f.slug)}
                className={`rounded-pill min-h-[44px] cursor-pointer border px-4 text-[13px] font-semibold ${
                  aktif
                    ? 'border-navy-900 bg-navy-900 text-surface'
                    : 'border-border-strong text-ink'
                }`}
              >
                {f.nama}
              </button>
            );
          })}
        </div>
        <Button type="submit" variant="primary" className="mt-4" disabled={mengirim}>
          {mengirim ? 'Menyimpan...' : 'Simpan fasilitas'}
        </Button>
      </form>
    </Card>
  );
}

function KelolaFoto({ profil, onSukses }: { profil: ProfilVenue; onSukses: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [alt, setAlt] = useState('');
  const [kategori, setKategori] = useState('lapangan');
  const [mengunggah, setMengunggah] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUnggah(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setError('Pilih foto dulu.');
      return;
    }
    setMengunggah(true);
    const fd = new FormData();
    fd.set('venueId', profil.id);
    fd.set('slug', profil.slug);
    fd.set('alt', alt);
    fd.set('kategori', kategori);
    fd.set('file', file);
    const hasil = await unggahFotoAction(fd);
    setMengunggah(false);
    if (!hasil.ok) {
      setError(hasil.pesan);
      return;
    }
    showToast('Foto diunggah.', 'success');
    if (inputRef.current) inputRef.current.value = '';
    setAlt('');
    onSukses();
  }

  async function hapus(foto: FotoItem) {
    if (!window.confirm('Hapus foto ini?')) return;
    const hasil = await hapusFotoAction(foto.id, foto.path);
    if (!hasil.ok) {
      showToast(hasil.pesan, 'danger');
      return;
    }
    showToast('Foto dihapus.', 'success');
    onSukses();
  }

  async function geser(foto: FotoItem, arah: -1 | 1) {
    const hasil = await ubahUrutanFotoAction(foto.id, Math.max(1, foto.urutan + arah));
    if (!hasil.ok) {
      showToast(hasil.pesan, 'danger');
      return;
    }
    onSukses();
  }

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="font-display text-ink text-[20px] font-bold">Foto venue</h2>
      <p className="text-muted text-[13px]">
        Maksimal 5 MB per foto (JPG, PNG, WebP, AVIF). Urutan pertama menjadi foto utama.
      </p>

      <form onSubmit={handleUnggah} className="mt-3 flex flex-wrap items-end gap-2">
        <div className="w-full sm:w-64">
          <label htmlFor="foto-venue" className="text-ink text-[13px] font-semibold">
            Pilih foto
          </label>
          <input
            ref={inputRef}
            id="foto-venue"
            name="foto-venue"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="rounded-control border-border-strong bg-surface text-ink mt-1.5 block min-h-[44px] w-full border px-3 py-2 text-[13px]"
          />
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
          Kategori
          <select
            value={kategori}
            onChange={(e) => setKategori(e.target.value)}
            className="rounded-control border-border-strong min-h-[44px] border px-3"
          >
            {KATEGORI_FOTO.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <div className="w-full sm:w-56">
          <Input
            name="alt-foto"
            label="Teks alternatif (opsional)"
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            placeholder="Contoh: Lapangan 1"
          />
        </div>
        <Button type="submit" variant="primary" disabled={mengunggah}>
          {mengunggah ? 'Mengunggah...' : 'Unggah foto'}
        </Button>
      </form>

      {error ? (
        <p role="alert" className="text-danger mt-2 text-[13px] font-medium">
          {error}
        </p>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {profil.foto.length === 0 ? (
          <p className="text-muted text-[13px]">Belum ada foto.</p>
        ) : null}
        {profil.foto.map((foto, i) => (
          <div key={foto.id} className="border-border rounded-card-sm overflow-hidden border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={foto.url} alt={foto.alt} className="h-36 w-full object-cover" />
            <div className="space-y-2 p-3">
              <p className="text-ink truncate text-[13px] font-semibold">{foto.alt}</p>
              <p className="text-muted text-[12px]">
                {KATEGORI_FOTO.find((k) => k.id === foto.kategori)?.label ?? foto.kategori} · urutan{' '}
                {foto.urutan}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => geser(foto, -1)}
                  disabled={i === 0}
                >
                  Naik
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => geser(foto, 1)}
                  disabled={i === profil.foto.length - 1}
                >
                  Turun
                </Button>
                <Button type="button" variant="danger" onClick={() => hapus(foto)}>
                  Hapus
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
