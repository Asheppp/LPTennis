'use client';

import { useState, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  lepasWaAction,
  mintaKodeWaAction,
  tautkanWaAction,
  ubahNamaAction,
} from '@/app/akun/actions';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { muatSesi } from '@/lib/auth/sesi-klien';
import {
  bookingAktif,
  bookingLunas,
  formatRentangJam,
  LABEL_STATUS,
  type StatusBookingWa,
} from '@/lib/booking-wa';
import { cn, formatRupiah } from '@/lib/format';
import type { BookingSaya, ProfilPemain } from '@/lib/store/akun-pemain';
import { formatWibDateLabel } from '@/lib/timezone';

export interface AkunPemainClientProps {
  profil: ProfilPemain;
  bookings: BookingSaya[];
  hariIni: string;
}

function formatWaTampil(noWa: string): string {
  const lokal = noWa.startsWith('62') ? `0${noWa.slice(2)}` : noWa;
  if (lokal.length >= 10) {
    return `${lokal.slice(0, 4)}-${lokal.slice(4, 8)}-${lokal.slice(8)}`;
  }
  return lokal;
}

function kelasStatus(status: StatusBookingWa): string {
  if (status === 'lunas' || status === 'selesai') {
    return 'border-success-border bg-success-bg text-success';
  }
  if (status === 'menunggu_konfirmasi' || status === 'menunggu_bayar') {
    return 'border-amber-300 bg-amber-100 text-amber-900';
  }
  return 'border-border-strong bg-bg text-muted';
}

/**
 * Halaman Akun Pemain (PRD F-12): ubah nama profil, tautkan/verifikasi nomor WhatsApp 6 digit
 * agar riwayat booking tamu ikut tersambung, dan lihat daftar booking gabungan.
 */
export function AkunPemainClient({ profil, bookings, hariIni }: AkunPemainClientProps) {
  const router = useRouter();

  // Form profil (ubah nama)
  const [nama, setNama] = useState(profil.nama);
  const [pesanNama, setPesanNama] = useState<{ jenis: 'ok' | 'galat'; teks: string } | null>(null);
  const [simpanNama, mulaiSimpanNama] = useTransition();

  // Form tautkan nomor WA
  const [ubahNomor, setUbahNomor] = useState(!profil.no_wa);
  const [noWa, setNoWa] = useState('');
  const [kode, setKode] = useState('');
  const [menungguKode, setMenungguKode] = useState<{
    tujuan: string;
    kodeDemo: string | null;
  } | null>(null);
  const [konfirmasiLepas, setKonfirmasiLepas] = useState(false);
  const [pesanWa, setPesanWa] = useState<{ jenis: 'ok' | 'galat'; teks: string } | null>(null);
  const [prosesWa, mulaiProsesWa] = useTransition();

  function handleSimpanNama(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPesanNama(null);
    mulaiSimpanNama(async () => {
      const hasil = await ubahNamaAction(nama);
      if (!hasil.ok) {
        setPesanNama({ jenis: 'galat', teks: hasil.pesan });
        return;
      }
      setPesanNama({ jenis: 'ok', teks: 'Nama tersimpan.' });
      await muatSesi(true);
      router.refresh();
    });
  }

  function handleMintaKode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPesanWa(null);
    mulaiProsesWa(async () => {
      const hasil = await mintaKodeWaAction(noWa);
      if (!hasil.ok) {
        setPesanWa({ jenis: 'galat', teks: hasil.pesan });
        return;
      }
      setKode('');
      setMenungguKode({ tujuan: hasil.tujuan, kodeDemo: hasil.kodeDemo });
    });
  }

  function handleVerifikasiKode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPesanWa(null);
    mulaiProsesWa(async () => {
      const hasil = await tautkanWaAction(kode);
      if (!hasil.ok) {
        setPesanWa({ jenis: 'galat', teks: hasil.pesan });
        return;
      }
      setMenungguKode(null);
      setUbahNomor(false);
      setNoWa('');
      setKode('');
      setPesanWa({
        jenis: 'ok',
        teks:
          hasil.jumlahBooking > 0
            ? `Nomor WhatsApp tertaut. ${hasil.jumlahBooking} riwayat booking ditemukan.`
            : 'Nomor WhatsApp tertaut. Booking berikutnya dengan nomor ini otomatis muncul di sini.',
      });
      await muatSesi(true);
      router.refresh();
    });
  }

  function handleLepasWa() {
    setPesanWa(null);
    mulaiProsesWa(async () => {
      const hasil = await lepasWaAction();
      if (!hasil.ok) {
        setPesanWa({ jenis: 'galat', teks: hasil.pesan });
        return;
      }
      setKonfirmasiLepas(false);
      setUbahNomor(true);
      setMenungguKode(null);
      setPesanWa({
        jenis: 'ok',
        teks: 'Nomor WhatsApp dilepas dari akun. Data booking tetap tersimpan di sistem.',
      });
      await muatSesi(true);
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted text-[13px] font-semibold">Akun Pemain</p>
          <h1 className="font-display text-ink mt-1 text-[28px] font-extrabold sm:text-[32px]">
            Halo, {profil.nama}
          </h1>
          <p className="text-muted mt-1 text-[14px]">
            Kelola profil, tautkan nomor WhatsApp, dan pantau semua booking lapangan tenis kamu.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/cek-pesanan" className={buttonVariants({ variant: 'secondary' })}>
            Cek pesanan lain
          </Link>
          <Link href="/" className={buttonVariants({ variant: 'primary' })}>
            Cari lapangan
          </Link>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profil pemain */}
        <Card className="p-6">
          <h2 className="font-display text-ink text-[20px] font-extrabold">Profil</h2>
          <p className="text-muted mt-1 text-[13px]">
            Nama dan email ini dipakai untuk mengisi otomatis formulir booking saat kamu masuk.
          </p>

          <form onSubmit={handleSimpanNama} className="mt-5 space-y-4">
            <Input
              name="email-akun"
              label="Email"
              type="email"
              value={profil.email}
              readOnly
              disabled
              helperText="Email mengikuti akun masuk (tautan email / Google)."
            />
            <Input
              name="nama-akun"
              label="Nama lengkap"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              minLength={2}
              maxLength={80}
              required
            />
            {pesanNama ? (
              <p
                role={pesanNama.jenis === 'galat' ? 'alert' : 'status'}
                className={cn(
                  'rounded-control border px-3 py-2 text-[13px] font-medium',
                  pesanNama.jenis === 'galat'
                    ? 'border-danger-border bg-danger-bg text-danger'
                    : 'border-success-border bg-success-bg text-success',
                )}
              >
                {pesanNama.teks}
              </p>
            ) : null}
            <Button type="submit" variant="primary" disabled={simpanNama || nama.trim().length < 2}>
              {simpanNama ? 'Menyimpan...' : 'Simpan nama'}
            </Button>
          </form>
        </Card>

        {/* Tautkan nomor WhatsApp */}
        <Card className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-ink text-[20px] font-extrabold">Nomor WhatsApp</h2>
              <p className="text-muted mt-1 text-[13px]">
                Tautkan nomor WhatsApp yang kamu pakai saat booking tamu supaya semua riwayat
                booking tampil di sini.
              </p>
            </div>
            {profil.no_wa ? (
              <span className="rounded-pill border-success-border bg-success-bg text-success shrink-0 border px-2.5 py-1 text-[12px] font-semibold">
                Tertaut
              </span>
            ) : null}
          </div>

          {pesanWa ? (
            <p
              role={pesanWa.jenis === 'galat' ? 'alert' : 'status'}
              className={cn(
                'rounded-control mt-4 border px-3 py-2 text-[13px] font-medium',
                pesanWa.jenis === 'galat'
                  ? 'border-danger-border bg-danger-bg text-danger'
                  : 'border-success-border bg-success-bg text-success',
              )}
            >
              {pesanWa.teks}
            </p>
          ) : null}

          {profil.no_wa && !ubahNomor ? (
            <div className="mt-5 space-y-4">
              <div className="border-border bg-bg rounded-[12px] border p-4">
                <p className="text-muted text-[12px] font-semibold">Nomor WhatsApp aktif</p>
                <p
                  className="text-ink mt-1 font-mono text-[18px] font-bold"
                  data-testid="nomor-wa-tertaut"
                >
                  {formatWaTampil(profil.no_wa)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setUbahNomor(true);
                    setMenungguKode(null);
                    setPesanWa(null);
                  }}
                >
                  Ganti nomor
                </Button>
                {!konfirmasiLepas ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setKonfirmasiLepas(true)}
                  >
                    Lepas nomor
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      disabled={prosesWa}
                      onClick={handleLepasWa}
                    >
                      {prosesWa ? 'Melepas...' : 'Ya, lepas nomor'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={prosesWa}
                      onClick={() => setKonfirmasiLepas(false)}
                    >
                      Batal
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ) : menungguKode ? (
            <form onSubmit={handleVerifikasiKode} className="mt-5 space-y-4">
              <p className="text-ink text-[14px]">
                Kode 6 digit dikirim ke <strong>{menungguKode.tujuan}</strong>. Masukkan kode
                tersebut dalam 10 menit untuk membuktikan nomor ini milikmu.
              </p>

              {menungguKode.kodeDemo ? (
                <div
                  role="status"
                  className="rounded-control border border-amber-300 bg-amber-100 px-4 py-3 text-[13px] text-amber-900"
                >
                  <p className="font-semibold">Mode demo (pengiriman WhatsApp simulasi)</p>
                  <p className="mt-1">
                    Kode verifikasi:{' '}
                    <code
                      data-testid="kode-wa-demo"
                      className="text-ink font-mono text-[16px] font-extrabold tracking-widest"
                    >
                      {menungguKode.kodeDemo}
                    </code>
                  </p>
                </div>
              ) : null}

              <Input
                name="kode-wa"
                label="Kode verifikasi (6 digit)"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={kode}
                onChange={(e) => setKode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
              />

              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="primary" disabled={prosesWa || kode.length !== 6}>
                  {prosesWa ? 'Memeriksa...' : 'Verifikasi & tautkan'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={prosesWa}
                  onClick={() => {
                    setMenungguKode(null);
                    setKode('');
                  }}
                >
                  Ganti nomor
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleMintaKode} className="mt-5 space-y-4">
              <Input
                name="no-wa-tautkan"
                label="Nomor WhatsApp"
                type="tel"
                inputMode="tel"
                required
                value={noWa}
                onChange={(e) => setNoWa(e.target.value)}
                placeholder="0812-3456-7890"
                helperText="Kami kirim kode verifikasi 6 digit agar riwayat booking aman."
              />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="primary" disabled={prosesWa || !noWa.trim()}>
                  {prosesWa ? 'Mengirim kode...' : 'Kirim kode verifikasi'}
                </Button>
                {profil.no_wa ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setUbahNomor(false);
                      setNoWa('');
                    }}
                  >
                    Batal
                  </Button>
                ) : null}
              </div>
            </form>
          )}
        </Card>
      </div>

      {/* Riwayat booking gabungan */}
      <section aria-labelledby="riwayat-booking-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="riwayat-booking-heading" className="font-display text-ink text-[22px] font-extrabold">
            Riwayat booking saya
          </h2>
          {profil.no_wa ? (
            <p className="text-muted text-[13px]">{bookings.length} booking tercatat</p>
          ) : null}
        </div>

        {!profil.no_wa ? (
          <Card className="p-6 text-center sm:p-8">
            <p className="text-ink text-[15px] font-semibold">
              Belum ada nomor WhatsApp yang ditautkan
            </p>
            <p className="text-muted mx-auto mt-1.5 max-w-md text-[14px]">
              Tautkan nomor WhatsApp di atas untuk menampilkan semua riwayat booking (termasuk
              booking yang dibuat sebelumnya sebagai tamu).
            </p>
          </Card>
        ) : bookings.length === 0 ? (
          <Card className="p-6 text-center sm:p-8">
            <p className="text-ink text-[15px] font-semibold">Belum ada booking</p>
            <p className="text-muted mx-auto mt-1.5 max-w-md text-[14px]">
              Booking yang dibuat dengan nomor {formatWaTampil(profil.no_wa)} akan langsung muncul
              di sini.
            </p>
            <div className="mt-4">
              <Link href="/" className={buttonVariants({ variant: 'primary' })}>
                Cari lapangan tenis
              </Link>
            </div>
          </Card>
        ) : (
          <div className="space-y-3" data-testid="daftar-booking-saya">
            {bookings.map((b) => {
              const tanggalLabel = formatWibDateLabel(b.tanggal, hariIni).fullLabel;
              const jamLabel = formatRentangJam(b.jam_mulai, b.durasi);
              const lunas = bookingLunas(b.status);
              const aktif = bookingAktif(b.status);
              const href = lunas
                ? `/tiket/${encodeURIComponent(b.kode)}?t=${encodeURIComponent(b.akses_token)}`
                : `/booking/${encodeURIComponent(b.kode)}?t=${encodeURIComponent(b.akses_token)}`;
              const labelAksi = lunas
                ? 'Lihat e-tiket'
                : aktif
                  ? 'Lanjut konfirmasi WA'
                  : 'Lihat detail';

              return (
                <Card
                  key={b.kode}
                  className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-ink font-mono text-[14px] font-bold">{b.kode}</span>
                      <span
                        className={cn(
                          'rounded-pill border px-2.5 py-0.5 text-[12px] font-semibold',
                          kelasStatus(b.status),
                        )}
                      >
                        {LABEL_STATUS[b.status] ?? b.status}
                      </span>
                    </div>
                    <p className="text-ink text-[16px] font-bold">
                      <Link
                        href={`/venue/${b.venue_slug}`}
                        className="hover:text-blue-600 hover:underline"
                      >
                        {b.venue}
                      </Link>
                      <span className="text-muted font-normal"> · {b.lapangan}</span>
                    </p>
                    <p className="text-muted text-[14px]">
                      {tanggalLabel} · {jamLabel} WIB ({b.durasi} jam)
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <p className="font-display text-ink text-[18px] font-extrabold tabular-nums">
                      {formatRupiah(b.total)}
                    </p>
                    <Link
                      href={href}
                      className={buttonVariants({
                        variant: lunas || aktif ? 'primary' : 'secondary',
                      })}
                    >
                      {labelAksi}
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
