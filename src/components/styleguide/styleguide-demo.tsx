'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, InfoCard, VenueCardPreview } from '@/components/ui/card';
import { Chip, TagChip } from '@/components/ui/chip';
import {
  CalendarIcon,
  CarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  InfoIcon,
  MapPinIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { Input, Select } from '@/components/ui/input';
import { SlotButton, type SlotStatus } from '@/components/ui/slot-button';
import { formatJam, formatRupiah } from '@/lib/format';

const KECAMATAN_OPTIONS = ['Semua Area', 'Banyumanik', 'Candisari', 'Gajahmungkur', 'Gayamsari'];

const SAMPLE_SLOTS: Array<{
  hour: number;
  price: number;
  baseStatus: 'empty' | 'prime' | 'booked';
}> = [
  { hour: 15, price: 110000, baseStatus: 'empty' },
  { hour: 16, price: 150000, baseStatus: 'prime' },
  { hour: 17, price: 150000, baseStatus: 'booked' },
  { hour: 18, price: 165000, baseStatus: 'prime' },
  { hour: 19, price: 165000, baseStatus: 'empty' },
  { hour: 20, price: 165000, baseStatus: 'booked' },
];

export function StyleguideDemo() {
  const [selectedKecamatan, setSelectedKecamatan] = useState<string>('Banyumanik');
  const [selectedHours, setSelectedHours] = useState<number[]>([19]);
  const [namaPemesan, setNamaPemesan] = useState('Raka Pratama');
  const [noWa, setNoWa] = useState('');

  function toggleHour(hour: number) {
    setSelectedHours((prev) =>
      prev.includes(hour) ? prev.filter((item) => item !== hour) : [...prev, hour].sort(),
    );
  }

  const totalSewa = SAMPLE_SLOTS.filter((slot) => selectedHours.includes(slot.hour)).reduce(
    (sum, slot) => sum + slot.price,
    0,
  );

  return (
    <div className="space-y-10">
      {/* Tombol */}
      <Card className="p-6">
        <h3 className="font-display text-ink text-[20px] font-bold">Tombol Utama &amp; Sekunder</h3>
        <p className="text-muted mt-1 text-[14px]">
          Target sentuh minimal 44 px, radius 10 px, varian latar terang dan latar gelap.
        </p>

        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div className="rounded-card-sm border-border bg-bg flex flex-wrap items-center gap-3 border p-5">
            <Button variant="primary">Lihat jadwal</Button>
            <Button variant="secondary">Filter venue</Button>
            <Button variant="ghost">Reset</Button>
            <Button variant="primary" disabled>
              Bayar (nonaktif)
            </Button>
          </div>

          <div className="dark-surface rounded-card-sm bg-navy-900 flex flex-wrap items-center gap-3 p-5">
            <Button variant="primary" surface="dark">
              Cari Lapangan
            </Button>
            <Button variant="secondary" surface="dark">
              Masuk
            </Button>
            <Button variant="ghost" surface="dark">
              Lewati
            </Button>
          </div>
        </div>
      </Card>

      {/* Chip Filter */}
      <Card className="p-6">
        <h3 className="font-display text-ink text-[20px] font-bold">Chip Filter</h3>
        <p className="text-muted mt-1 text-[14px]">
          Aktif: <code className="text-ink">navy-900</code> + teks putih. Tidak aktif: putih +
          garis. Klik chip untuk mencoba state interaktif.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          {KECAMATAN_OPTIONS.map((kecamatan) => (
            <Chip
              key={kecamatan}
              active={selectedKecamatan === kecamatan}
              onClick={() => setSelectedKecamatan(kecamatan)}
            >
              {kecamatan}
            </Chip>
          ))}
        </div>

        <div className="border-border mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
          <span className="text-muted text-[13px] font-semibold">Tag fasilitas kartu:</span>
          <TagChip>Parkir Mobil</TagChip>
          <TagChip>Shower</TagChip>
          <TagChip>Lampu Malam</TagChip>
          <TagChip tone="accent">Terverifikasi</TagChip>
        </div>
      </Card>

      {/* Input & Select */}
      <Card className="p-6">
        <h3 className="font-display text-ink text-[20px] font-bold">Input &amp; Pilihan</h3>
        <p className="text-muted mt-1 text-[14px]">
          Tinggi minimal 44 px, radius 10 px, lengkap dengan label dan pesan validasi aksesibel.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <Input
            name="demo-nama"
            label="Nama pemesan"
            placeholder="Contoh: Raka Pratama"
            value={namaPemesan}
            onChange={(e) => setNamaPemesan(e.target.value)}
            helperText="Ditampilkan pada e-tiket venue."
          />
          <Input
            name="demo-wa"
            label="Nomor WhatsApp"
            placeholder="0812xxxxxxxx"
            value={noWa}
            onChange={(e) => setNoWa(e.target.value)}
            error={
              noWa.trim() === '' ? 'Nomor WhatsApp wajib diisi untuk kirim e-tiket.' : undefined
            }
          />
          <Select name="demo-permukaan" label="Permukaan lapangan" defaultValue="hard">
            <option value="all">Semua permukaan</option>
            <option value="hard">Hard Court</option>
            <option value="clay">Clay</option>
            <option value="grass">Rumput Sintetis</option>
          </Select>
        </div>
      </Card>

      {/* Slot Jam */}
      <Card className="p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="font-display text-ink text-[20px] font-bold">Slot Jam Interaktif</h3>
            <p className="text-muted mt-1 text-[14px]">
              Kosong, prime time (<code className="text-ink">slot-prime</code>), dipilih (
              <code className="text-ink">navy-900</code>), dan terisi (
              <code className="text-ink">slot-booked</code> dicoret).
            </p>
          </div>
          <div className="rounded-control border-border bg-bg border px-4 py-2 text-right">
            <p className="text-muted text-[12px]">
              {selectedHours.length > 0
                ? `Terpilih: ${selectedHours.map(formatJam).join(', ')}`
                : 'Belum ada jam dipilih'}
            </p>
            <p className="font-display text-ink text-[18px] font-extrabold">
              {formatRupiah(totalSewa)}
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
          {SAMPLE_SLOTS.map((slot) => {
            let status: SlotStatus = slot.baseStatus;
            if (slot.baseStatus !== 'booked' && selectedHours.includes(slot.hour)) {
              status = 'selected';
            }
            return (
              <SlotButton
                key={slot.hour}
                hour={slot.hour}
                price={slot.price}
                status={status}
                onClick={() => toggleHour(slot.hour)}
              />
            );
          })}
        </div>
      </Card>

      {/* Kartu Info & Kartu Venue */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <h3 className="font-display text-ink text-[20px] font-bold">Kartu Info Venue</h3>
          <div className="grid grid-cols-2 gap-3">
            <InfoCard
              label="Jarak"
              value="3,2 km"
              caption="± 10 mnt naik motor"
              icon={<MapPinIcon />}
            />
            <InfoCard
              label="Parkir"
              value="14 mobil · 40 motor"
              caption="Gratis · halaman depan"
              icon={<CarIcon />}
            />
            <InfoCard
              label="Jam buka"
              value="06.00 – 22.00"
              caption="Lampu menyala 17.30"
              icon={<ClockIcon />}
            />
            <InfoCard
              label="Lapangan"
              value="3 lapangan"
              caption="2 Hard Court · 1 Indoor"
              icon={<ShieldCheckIcon />}
            />
          </div>

          <Card className="p-5">
            <h4 className="font-display text-ink text-[16px] font-bold">
              Ikon SVG Garis (Stroke 2)
            </h4>
            <div className="mt-3 flex flex-wrap gap-3 text-blue-600">
              <span className="rounded-control border-border bg-bg inline-flex h-11 w-11 items-center justify-center border">
                <SearchIcon className="h-5 w-5" />
              </span>
              <span className="rounded-control border-border bg-bg inline-flex h-11 w-11 items-center justify-center border">
                <CalendarIcon className="h-5 w-5" />
              </span>
              <span className="rounded-control border-border bg-bg inline-flex h-11 w-11 items-center justify-center border">
                <MapPinIcon className="h-5 w-5" />
              </span>
              <span className="rounded-control border-border bg-bg inline-flex h-11 w-11 items-center justify-center border">
                <CarIcon className="h-5 w-5" />
              </span>
              <span className="rounded-control border-border bg-bg inline-flex h-11 w-11 items-center justify-center border">
                <ClockIcon className="h-5 w-5" />
              </span>
              <span className="rounded-control border-border bg-bg inline-flex h-11 w-11 items-center justify-center border">
                <CheckIcon className="h-5 w-5" />
              </span>
              <span className="rounded-control border-border bg-bg inline-flex h-11 w-11 items-center justify-center border">
                <ChevronLeftIcon className="h-5 w-5" />
              </span>
              <span className="rounded-control border-border bg-bg inline-flex h-11 w-11 items-center justify-center border">
                <ChevronRightIcon className="h-5 w-5" />
              </span>
              <span className="rounded-control border-border bg-bg inline-flex h-11 w-11 items-center justify-center border">
                <InfoIcon className="h-5 w-5" />
              </span>
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-7">
          <h3 className="font-display text-ink text-[20px] font-bold">Kartu Venue (Contoh)</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <VenueCardPreview
              name="[Venue A]"
              kecamatan="Banyumanik"
              photoCount={5}
              distanceLabel="3,2 km"
              courtsSummary="2 Hard Court · Outdoor"
              parkingLabel="Parkir mobil & motor"
              hoursLabel="06.00 – 22.00"
              facilities={['Parkir Mobil', 'Shower', 'Lampu Malam']}
              availableToday={6}
              startingPrice={110000}
              surfaceTone="hard"
              href="#slot-demo"
            />
            <VenueCardPreview
              name="[Venue B]"
              kecamatan="Candisari"
              photoCount={4}
              distanceLabel="4,8 km"
              courtsSummary="3 Lapangan · Indoor"
              parkingLabel="Parkir gedung gratis"
              hoursLabel="06.00 – 22.00"
              facilities={['Indoor', 'Sewa Raket', 'Kantin']}
              availableToday={4}
              startingPrice={150000}
              surfaceTone="indoor"
              href="#slot-demo"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
