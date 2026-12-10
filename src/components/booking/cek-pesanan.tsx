'use client';

import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { batalkanBookingAction, cekPesananAction } from '@/app/booking/actions';
import { BookingWaView } from '@/components/booking/booking-wa-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { showToast } from '@/components/ui/toast';
import { bookingAktif, normalisasiWa, type BookingPublik } from '@/lib/booking-wa';

/** Cek pesanan tanpa akun (PRD F-17): kode booking + nomor WhatsApp. */
export function CekPesanan() {
  const searchParams = useSearchParams();
  const [kode, setKode] = useState(() => (searchParams.get('kode') ?? '').toUpperCase());
  const [noWa, setNoWa] = useState('');
  const [booking, setBooking] = useState<BookingPublik | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [yakinBatal, setYakinBatal] = useState(false);
  const [membatalkan, setMembatalkan] = useState(false);

  async function cek(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGalat(null);
    if (!/^LPT-[A-Z0-9]{5,8}$/.test(kode.trim().toUpperCase())) {
      setGalat('Kode booking berformat LPT-XXXXX.');
      return;
    }
    if (!normalisasiWa(noWa)) {
      setGalat('Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890.');
      return;
    }
    setMemuat(true);
    const hasil = await cekPesananAction(kode.trim().toUpperCase(), noWa);
    setMemuat(false);
    if (hasil.ok) {
      setBooking(hasil.booking);
      setYakinBatal(false);
    } else {
      setBooking(null);
      setGalat(hasil.pesan);
    }
  }

  async function batalkan() {
    if (!booking) return;
    setMembatalkan(true);
    const hasil = await batalkanBookingAction(booking.kode, noWa);
    setMembatalkan(false);
    setYakinBatal(false);
    if (hasil.ok) {
      if (hasil.booking) setBooking(hasil.booking);
      showToast('Booking dibatalkan. Jamnya sudah dilepas.', 'success');
    } else {
      showToast(hasil.pesan, 'danger');
    }
  }

  if (booking) {
    return (
      <BookingWaView
        bookingAwal={booking}
        token={booking.aksesToken}
        aksiTambahan={
          <div className="space-y-3">
            {bookingAktif(booking.status) ? (
              <Card className="space-y-3 p-5">
                <h2 className="font-display text-ink text-[17px] font-bold">Batalkan booking</h2>
                <p className="text-muted text-[14px]">
                  Jam akan dilepas dan bisa dipesan orang lain. Untuk ganti jadwal, hubungi admin
                  lewat WhatsApp.
                </p>
                {yakinBatal ? (
                  <div className="flex flex-wrap gap-2">
                    <Button variant="danger" onClick={() => void batalkan()} disabled={membatalkan}>
                      {membatalkan ? 'Membatalkan...' : 'Ya, batalkan booking'}
                    </Button>
                    <Button variant="secondary" onClick={() => setYakinBatal(false)}>
                      Tidak jadi
                    </Button>
                  </div>
                ) : (
                  <Button variant="secondary" onClick={() => setYakinBatal(true)}>
                    Batalkan booking
                  </Button>
                )}
              </Card>
            ) : booking.status === 'lunas' ? (
              <p className="text-muted text-[13px]">
                Booking yang sudah lunas dibatalkan atau diganti jadwalnya lewat WhatsApp ke admin.
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => setBooking(null)}
              className="min-h-[44px] text-[14px] font-semibold text-blue-600 underline underline-offset-2"
            >
              Cek booking lain
            </button>
          </div>
        }
      />
    );
  }

  return (
    <Card className="mx-auto max-w-md p-6 sm:p-8">
      <h1 className="font-display text-ink text-[28px] font-extrabold">Cek pesanan</h1>
      <p className="text-muted mt-1.5 text-[14px]">
        Masukkan kode booking dan nomor WhatsApp yang dipakai saat booking.
      </p>
      <form onSubmit={(e) => void cek(e)} noValidate className="mt-6 space-y-4">
        <Input
          name="kode"
          label="Kode booking"
          placeholder="LPT-XXXXX"
          autoCapitalize="characters"
          spellCheck={false}
          value={kode}
          onChange={(e) => setKode(e.target.value.toUpperCase())}
          required
        />
        <Input
          name="noWa"
          label="Nomor WhatsApp"
          type="tel"
          inputMode="tel"
          placeholder="0812xxxxxxxx"
          autoComplete="tel"
          value={noWa}
          onChange={(e) => setNoWa(e.target.value)}
          required
        />
        {galat ? (
          <p
            role="alert"
            className="rounded-control border-danger-border bg-danger-bg text-danger border px-3 py-2 text-[13px] font-medium"
          >
            {galat}
          </p>
        ) : null}
        <Button type="submit" variant="primary" fullWidth disabled={memuat}>
          {memuat ? 'Mencari...' : 'Cek pesanan'}
        </Button>
      </form>
    </Card>
  );
}
