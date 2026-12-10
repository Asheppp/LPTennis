'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { showToast } from '@/components/ui/toast';
import { formatJam, formatRupiah } from '@/lib/format';
import { formatWibDateLabel } from '@/lib/timezone';
import type { AntrianItem, TeksWa, VenueMitra } from '@/lib/mitra/data';
import {
  konfirmasiBookingAction,
  konfirmasiTunaiAction,
  perpanjangAction,
  tandaiLunasAction,
  tolakBookingAction,
} from '@/app/mitra/actions';
import { HitungMundur, isiTemplate, labelJam, samarkanWa, tautanWa } from './bersama';

export interface PropsTabAntrian {
  /** Venue yang sedang dikelola; `null` di antrian admin (venue dibaca dari tiap item). */
  venue: Pick<VenueMitra, 'nama' | 'slug'> | null;
  antrian: AntrianItem[];
  teksWa: TeksWa;
  /** URL absolut situs (dari header request) untuk tautan di dalam pesan WhatsApp. */
  origin: string;
}

function waktuWib(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

interface AksiWaSiap {
  kode: string;
  nama: string;
  labelTombol: string;
  keterangan: string;
  href: string;
}

export function TabAntrian({ venue, antrian, teksWa, origin }: PropsTabAntrian) {
  const router = useRouter();
  const [tab, setTab] = useState<'konfirmasi' | 'bayar'>('konfirmasi');
  const [lunasUntuk, setLunasUntuk] = useState<AntrianItem | null>(null);
  const [tolakUntuk, setTolakUntuk] = useState<AntrianItem | null>(null);
  const [memproses, setMemproses] = useState<string | null>(null);
  const [aksiWa, setAksiWa] = useState<AksiWaSiap | null>(null);

  const daftar = antrian.filter((a) =>
    tab === 'konfirmasi' ? a.status === 'menunggu_konfirmasi' : a.status === 'menunggu_bayar',
  );
  const jumlah = (status: string) => antrian.filter((a) => a.status === status).length;

  function dataPesan(a: AntrianItem) {
    return {
      nama: a.pemesanNama,
      kode: a.kode,
      venue: a.venueNama ?? venue?.nama ?? '',
      lapangan: a.courtNama,
      tanggal: formatWibDateLabel(a.tanggal).fullLabel,
      jam: `${labelJam(a.jamMulai)}–${formatJam(a.jamMulai + a.durasiJam)}`,
      durasi: String(a.durasiJam),
      total: formatRupiah(a.total),
      instruksi_bayar: teksWa.instruksiBayar,
      link_venue: `${origin}/venue/${a.venueSlug ?? venue?.slug ?? ''}`,
    };
  }

  function tautanPengingat(a: AntrianItem): string {
    return tautanWa(a.noWa, isiTemplate(teksWa.templatePengingat, dataPesan(a)));
  }

  async function konfirmasi(a: AntrianItem, tunai: boolean) {
    setMemproses(a.kode);
    const hasil = tunai
      ? await konfirmasiTunaiAction(a.kode)
      : await konfirmasiBookingAction(a.kode);
    setMemproses(null);
    if (!hasil.ok) {
      showToast(hasil.pesan, 'danger');
      return;
    }
    showToast(
      tunai
        ? `${a.kode} dikonfirmasi, bayar tunai di venue. Kabari pemain lewat WhatsApp.`
        : `${a.kode} dikonfirmasi. Kirim cara bayar lewat WhatsApp.`,
      'success',
    );
    const pesan = isiTemplate(tunai ? teksWa.templateTunai : teksWa.templateBayar, {
      ...dataPesan(a),
      batas_bayar: `${waktuWib(hasil.batas)} WIB`,
    });
    setAksiWa({
      kode: a.kode,
      nama: a.pemesanNama,
      labelTombol: tunai ? 'Buka WhatsApp (info bayar tunai)' : 'Buka WhatsApp (cara bayar)',
      keterangan: tunai
        ? 'Booking dikonfirmasi bayar tunai di venue. Kirim konfirmasi ke pemain:'
        : 'Booking dikonfirmasi. Kirim instruksi pembayaran ke pemain:',
      href: tautanWa(a.noWa, pesan),
    });
    router.refresh();
  }

  async function perpanjang(a: AntrianItem) {
    setMemproses(a.kode);
    const hasil = await perpanjangAction(a.kode, 30);
    setMemproses(null);
    if (!hasil.ok) {
      showToast(hasil.pesan, 'danger');
      return;
    }
    showToast(`Batas waktu ${a.kode} ditambah 30 menit.`, 'success');
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-6">
        <h2 className="font-display text-ink text-[20px] font-bold">Antrian konfirmasi</h2>
        <p className="text-muted text-[13px]">
          Urut batas waktu terdekat. Konfirmasi ketersediaan, lalu kirim cara bayar lewat WhatsApp.
          Booking yang lewat batas otomatis hangus dan jamnya dilepas.
        </p>

        <div className="mt-4 flex gap-2" role="tablist" aria-label="Status antrian">
          {(
            [
              ['konfirmasi', `Menunggu konfirmasi (${jumlah('menunggu_konfirmasi')})`],
              ['bayar', `Menunggu bayar (${jumlah('menunggu_bayar')})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`rounded-control min-h-[44px] cursor-pointer px-3.5 text-[13px] font-semibold ${
                tab === id ? 'text-navy-900 bg-sky-300' : 'border-border text-muted border'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {aksiWa ? (
        <Card
          role="status"
          data-testid="banner-wa-siap"
          className="border-success-border bg-success-bg flex flex-wrap items-center justify-between gap-3 p-4"
        >
          <div className="min-w-0">
            <p className="text-ink text-[14px] font-bold">
              {aksiWa.kode} · {aksiWa.nama}
            </p>
            <p className="text-ink/85 text-[13px]">{aksiWa.keterangan}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={aksiWa.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-surface rounded-control inline-flex min-h-[44px] items-center bg-[#1F7A4D] px-4 text-[14px] font-semibold hover:bg-[#19653F]"
            >
              {aksiWa.labelTombol}
            </a>
            <Button type="button" variant="secondary" onClick={() => setAksiWa(null)}>
              Tutup
            </Button>
          </div>
        </Card>
      ) : null}

      {daftar.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-muted text-[14px]">
            Tidak ada booking{' '}
            {tab === 'konfirmasi' ? 'yang menunggu konfirmasi' : 'yang menunggu pembayaran'}.
          </p>
        </Card>
      ) : null}

      {daftar.map((a) => (
        <Card key={a.kode} className="p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-display text-ink text-[18px] font-extrabold">{a.kode}</p>
              {a.venueNama ? (
                <p className="text-navy-700 text-[13px] font-semibold">{a.venueNama}</p>
              ) : null}
              <p className="text-ink text-[14px] font-semibold">{a.pemesanNama}</p>
              <p className="text-muted text-[13px]">
                {samarkanWa(a.noWa)} · {a.courtNama}
              </p>
              <p className="text-muted text-[13px]">
                {formatWibDateLabel(a.tanggal).fullLabel} · {labelJam(a.jamMulai)}–
                {formatJam(a.jamMulai + a.durasiJam)} ({a.durasiJam} jam)
              </p>
            </div>
            <div className="text-right">
              <p className="font-display text-ink text-[18px] font-extrabold">
                {formatRupiah(a.total)}
              </p>
              <p className="text-muted text-[12px]">Diajukan {waktuWib(a.dibuatPada)} WIB</p>
              {a.waDibukaPada ? (
                <p className="text-[12px] font-semibold text-blue-600">
                  Pemain sudah membuka WhatsApp
                </p>
              ) : null}
              {a.bayarDiTempat ? (
                <p className="text-[12px] font-semibold text-amber-700">Bayar tunai di venue</p>
              ) : null}
            </div>
          </div>

          <div className="border-border mt-3 flex flex-wrap items-center gap-3 border-t pt-3">
            <HitungMundur target={a.ditahanSampai} />
            <a
              href={tautanPengingat(a)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[13px] font-semibold text-blue-600 hover:underline"
            >
              Chat WhatsApp ke pemain
            </a>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {a.status === 'menunggu_konfirmasi' ? (
              <>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => konfirmasi(a, false)}
                  disabled={memproses === a.kode}
                >
                  Konfirmasi tersedia
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => konfirmasi(a, true)}
                  disabled={memproses === a.kode}
                >
                  Konfirmasi – bayar tunai di tempat
                </Button>
              </>
            ) : null}
            <Button type="button" variant="primary" onClick={() => setLunasUntuk(a)}>
              Tandai lunas
            </Button>
            {a.bayarDiTempat ? null : (
              <Button type="button" variant="secondary" onClick={() => perpanjang(a)}>
                Perpanjang +30 menit
              </Button>
            )}
            <Button type="button" variant="secondary" onClick={() => setTolakUntuk(a)}>
              Tolak
            </Button>
          </div>
        </Card>
      ))}

      {lunasUntuk ? (
        <ModalLunas
          item={lunasUntuk}
          onTutup={() => setLunasUntuk(null)}
          onSukses={(aksesToken) => {
            const pesan = isiTemplate(teksWa.templateLunas, {
              ...dataPesan(lunasUntuk),
              link_tiket: `${origin}/tiket/${lunasUntuk.kode}?t=${aksesToken}`,
            });
            setAksiWa({
              kode: lunasUntuk.kode,
              nama: lunasUntuk.pemesanNama,
              labelTombol: 'Buka WhatsApp (kirim e-tiket)',
              keterangan: 'Pembayaran dicatat lunas. Kirim link e-tiket ke pemain:',
              href: tautanWa(lunasUntuk.noWa, pesan),
            });
            setLunasUntuk(null);
            router.refresh();
          }}
        />
      ) : null}

      {tolakUntuk ? (
        <ModalTolak
          item={tolakUntuk}
          onTutup={() => setTolakUntuk(null)}
          onSukses={(alasanTolak) => {
            const pesan = isiTemplate(teksWa.templateTolak, {
              ...dataPesan(tolakUntuk),
              alasan: alasanTolak || 'Jadwal sudah tidak tersedia',
            });
            setAksiWa({
              kode: tolakUntuk.kode,
              nama: tolakUntuk.pemesanNama,
              labelTombol: 'Buka WhatsApp (info penolakan)',
              keterangan: 'Booking ditolak dan jamnya dilepas. Kabari pemain lewat WhatsApp:',
              href: tautanWa(tolakUntuk.noWa, pesan),
            });
            setTolakUntuk(null);
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}

function ModalLunas({
  item,
  onTutup,
  onSukses,
}: {
  item: AntrianItem;
  onTutup: () => void;
  onSukses: (aksesToken: string) => void;
}) {
  const [metode, setMetode] = useState(item.bayarDiTempat ? 'tunai' : 'qris');
  const [jumlah, setJumlah] = useState(String(item.total));
  const [referensi, setReferensi] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMengirim(true);
    const hasil = await tandaiLunasAction(item.kode, metode, Number(jumlah), referensi);
    setMengirim(false);
    if (!hasil.ok) {
      setError(hasil.pesan);
      return;
    }
    showToast(
      hasil.emailETiket
        ? `${item.kode} ditandai lunas. E-tiket dikirim ke ${hasil.emailETiket} (simulasi).`
        : `${item.kode} ditandai lunas.`,
      'success',
    );
    onSukses(hasil.aksesToken);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-lunas"
        className="bg-surface rounded-t-card-lg sm:rounded-card-lg w-full max-w-md p-5"
      >
        <h2 id="judul-lunas" className="font-display text-ink text-[20px] font-bold">
          Tandai lunas · {item.kode}
        </h2>
        <p className="text-muted text-[13px]">Catat pembayaran yang sudah diterima dari pemain.</p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold">
            Metode
            <select
              value={metode}
              onChange={(e) => setMetode(e.target.value)}
              className="rounded-control border-border-strong min-h-[44px] border px-3"
            >
              <option value="transfer">Transfer</option>
              <option value="qris">QRIS</option>
              <option value="tunai">Tunai</option>
              <option value="lainnya">Lainnya</option>
            </select>
          </label>
          <Input
            name="jumlah-bayar"
            label="Jumlah (Rp)"
            inputMode="numeric"
            value={jumlah}
            onChange={(e) => setJumlah(e.target.value.replace(/[^0-9]/g, ''))}
            required
          />
          <Input
            name="referensi-bayar"
            label="Referensi (opsional)"
            value={referensi}
            onChange={(e) => setReferensi(e.target.value)}
            placeholder="Nomor transaksi / catatan"
          />
          {error ? (
            <p role="alert" className="text-danger text-[13px] font-medium">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" disabled={mengirim}>
              {mengirim ? 'Menyimpan...' : 'Simpan pembayaran'}
            </Button>
            <Button type="button" variant="secondary" onClick={onTutup}>
              Batal
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ModalTolak({
  item,
  onTutup,
  onSukses,
}: {
  item: AntrianItem;
  onTutup: () => void;
  onSukses: (alasan: string) => void;
}) {
  const [alasan, setAlasan] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMengirim(true);
    const hasil = await tolakBookingAction(item.kode, alasan);
    setMengirim(false);
    if (!hasil.ok) {
      setError(hasil.pesan);
      return;
    }
    showToast(`${item.kode} ditolak dan jamnya dilepas.`, 'success');
    onSukses(alasan.trim());
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-tolak"
        className="bg-surface rounded-t-card-lg sm:rounded-card-lg w-full max-w-md p-5"
      >
        <h2 id="judul-tolak" className="font-display text-ink text-[20px] font-bold">
          Tolak booking · {item.kode}
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <Input
            name="alasan-tolak"
            label="Alasan"
            required
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            placeholder="Contoh: lapangan sedang diperbaiki"
          />
          {error ? (
            <p role="alert" className="text-danger text-[13px] font-medium">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" disabled={mengirim}>
              {mengirim ? 'Menyimpan...' : 'Tolak booking'}
            </Button>
            <Button type="button" variant="secondary" onClick={onTutup}>
              Batal
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
