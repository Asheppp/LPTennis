'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CheckIcon } from '@/components/ui/icons';
import { Input, Select } from '@/components/ui/input';
import { ajukanVenueAction } from '@/app/daftar-venue/actions';
import { Turnstile } from '@/components/booking/turnstile';
import { DAFTAR_KECAMATAN } from '@/lib/pengajuan-venue';
import { submitVenueApplication } from '@/lib/store/admin';
import { errorMessage } from '@/lib/store/errors';

const STEPS = [
  'Kirim formulir ini.',
  'Admin LP Tennis memeriksa dan menyetujui pengajuan.',
  'Akun mitra dibuat dan venue masuk sebagai draf.',
  'Lengkapi lapangan, tarif, dan foto di Dashboard Mitra, lalu admin menerbitkannya.',
];

interface PengajuanTerkirim {
  namaPemilik: string;
  namaVenue: string;
  email: string;
}

/**
 * Formulir pendaftaran venue. `online` = Supabase aktif: dikirim lewat server action (Turnstile +
 * rate limit) ke `venue_applications`. Tanpa itu, mode prototipe menyimpan di browser.
 */
export function FormDaftarVenue({ online }: { online: boolean }) {
  const [namaPemilik, setNamaPemilik] = useState('');
  const [noWa, setNoWa] = useState('');
  const [email, setEmail] = useState('');
  const [namaVenue, setNamaVenue] = useState('');
  const [kecamatan, setKecamatan] = useState('');
  const [alamat, setAlamat] = useState('');
  const [jumlahLapangan, setJumlahLapangan] = useState('2');
  const [pengelolaResmi, setPengelolaResmi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<PengajuanTerkirim | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [turnstileGagal, setTurnstileGagal] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const input = {
      namaPemilik,
      noWa,
      email,
      namaVenue,
      kecamatan,
      alamat,
      jumlahLapangan: Number(jumlahLapangan),
      pengelolaResmi,
    };

    if (!online) {
      try {
        const application = submitVenueApplication(input);
        setSubmitted(application);
        window.scrollTo({ top: 0 });
      } catch (err) {
        setError(errorMessage(err, 'Pengajuan gagal dikirim. Coba lagi.'));
      }
      return;
    }

    if (!turnstileToken) {
      setError(
        turnstileGagal
          ? 'Pemeriksaan keamanan tidak bisa dimuat. Periksa koneksi lalu muat ulang halaman.'
          : 'Tunggu pemeriksaan keamanan selesai (beberapa detik), lalu tekan lagi.',
      );
      return;
    }
    setMengirim(true);
    const hasil = await ajukanVenueAction({ ...input, turnstileToken });
    // Token Turnstile hanya berlaku sekali.
    setTurnstileReset((n) => n + 1);
    setTurnstileToken(null);
    setMengirim(false);
    if (!hasil.ok) {
      setError(hasil.pesan);
      return;
    }
    setSubmitted({ namaPemilik: namaPemilik.trim(), namaVenue: namaVenue.trim(), email });
    window.scrollTo({ top: 0 });
  }

  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-10 sm:py-12">
        <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7">
            {submitted ? (
              <Card className="p-6 sm:p-8" role="status">
                <span className="bg-success-bg text-success inline-flex h-11 w-11 items-center justify-center rounded-full">
                  <CheckIcon className="h-6 w-6" />
                </span>
                <h1 className="font-display text-ink mt-3 text-[26px] font-extrabold">
                  Pengajuan terkirim
                </h1>
                <p className="text-muted mt-2 text-[15px]">
                  Terima kasih, {submitted.namaPemilik}. Pengajuan{' '}
                  <span className="text-ink font-semibold">{submitted.namaVenue}</span> sedang
                  menunggu persetujuan admin.{' '}
                  {online
                    ? 'Admin LP Tennis akan menghubungi kamu lewat WhatsApp atau email setelah pengajuan diperiksa.'
                    : 'Di versi sungguhan kamu dihubungi lewat WhatsApp.'}
                </p>
                {online ? (
                  <div className="mt-5">
                    <Link href="/" className={buttonVariants({ variant: 'primary' })}>
                      Kembali ke beranda
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="rounded-control border-border bg-bg text-ink mt-4 border p-4 text-[14px]">
                      <p className="font-semibold">Coba alurnya di mode demo:</p>
                      <ol className="text-muted mt-1 list-decimal space-y-1 pl-5">
                        <li>
                          Masuk sebagai admin, buka tab{' '}
                          <span className="text-ink">Pengajuan venue</span>, lalu klik Setujui.
                        </li>
                        <li>
                          Masuk dengan username dari bagian depan email (
                          <span className="text-ink">{submitted.email.split('@')[0]}</span>, atau
                          yang disebutkan admin saat menyetujui) dan kata sandi{' '}
                          <span className="text-ink">mitra123</span> untuk mengelola venue draf.
                        </li>
                      </ol>
                    </div>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <Link
                        href="/masuk?callbackUrl=%2Fadmin"
                        className={buttonVariants({ variant: 'primary' })}
                      >
                        Masuk sebagai admin
                      </Link>
                      <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
                        Kembali ke beranda
                      </Link>
                    </div>
                  </>
                )}
              </Card>
            ) : (
              <Card className="p-6 sm:p-8">
                <h1 className="font-display text-ink text-[28px] font-extrabold">
                  Daftarkan venue kamu
                </h1>
                <p className="text-muted mt-1.5 text-[14px]">
                  Untuk pemilik atau pengelola resmi lapangan tenis di Kota Semarang.
                </p>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <fieldset className="space-y-4">
                    <legend className="text-ink text-[15px] font-bold">Data pengelola</legend>
                    <Input
                      name="namaPemilik"
                      label="Nama lengkap"
                      autoComplete="name"
                      required
                      value={namaPemilik}
                      onChange={(e) => setNamaPemilik(e.target.value)}
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        name="noWa"
                        label="Nomor WhatsApp"
                        type="tel"
                        autoComplete="tel"
                        required
                        value={noWa}
                        onChange={(e) => setNoWa(e.target.value)}
                        placeholder="0812xxxxxxxx"
                      />
                      <Input
                        name="email"
                        label="Email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        helperText="Dipakai untuk masuk ke Dashboard Mitra"
                      />
                    </div>
                  </fieldset>

                  <fieldset className="border-border space-y-4 border-t pt-5">
                    <legend className="text-ink text-[15px] font-bold">Data venue</legend>
                    <Input
                      name="namaVenue"
                      label="Nama venue"
                      required
                      value={namaVenue}
                      onChange={(e) => setNamaVenue(e.target.value)}
                      placeholder="Contoh: Lapangan Tenis Sumber Rejeki"
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Select
                        name="kecamatan"
                        label="Kecamatan"
                        required
                        value={kecamatan}
                        onChange={(e) => setKecamatan(e.target.value)}
                      >
                        <option value="">Pilih kecamatan</option>
                        {DAFTAR_KECAMATAN.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </Select>
                      <Input
                        name="jumlahLapangan"
                        label="Jumlah lapangan"
                        type="number"
                        min={1}
                        max={12}
                        required
                        value={jumlahLapangan}
                        onChange={(e) => setJumlahLapangan(e.target.value)}
                      />
                    </div>
                    <Input
                      name="alamat"
                      label="Alamat lengkap"
                      autoComplete="street-address"
                      required
                      value={alamat}
                      onChange={(e) => setAlamat(e.target.value)}
                    />
                    <label className="text-ink flex min-h-[44px] cursor-pointer items-start gap-2.5 text-[14px]">
                      <input
                        type="checkbox"
                        checked={pengelolaResmi}
                        onChange={(e) => setPengelolaResmi(e.target.checked)}
                        className="accent-navy-900 mt-0.5 h-4 w-4"
                      />
                      Saya pemilik atau pengelola resmi venue ini.
                    </label>
                  </fieldset>

                  {error ? (
                    <p
                      role="alert"
                      className="rounded-control border-danger-border bg-danger-bg text-danger border px-3 py-2 text-[13px] font-medium"
                    >
                      {error}
                    </p>
                  ) : null}

                  {online ? (
                    <Turnstile
                      onToken={setTurnstileToken}
                      resetKey={turnstileReset}
                      onGagalMuat={() => setTurnstileGagal(true)}
                    />
                  ) : null}

                  <Button type="submit" variant="primary" fullWidth disabled={mengirim}>
                    {mengirim ? 'Mengirim…' : 'Kirim pengajuan'}
                  </Button>
                  <p className="text-muted text-[12px] leading-relaxed">
                    {online
                      ? 'Data ini hanya dipakai admin LP Tennis untuk meninjau pendaftaran venue.'
                      : 'Mode demo: pengajuan disimpan di browser ini saja dan tidak dikirim ke mana pun.'}
                  </p>
                </form>
              </Card>
            )}
          </div>

          <aside className="lg:col-span-5">
            <Card size="sm" className="p-5">
              <h2 className="font-display text-ink text-[18px] font-bold">Alur bergabung</h2>
              <ol className="mt-3 space-y-3">
                {STEPS.map((step, i) => (
                  <li key={step} className="flex gap-3 text-[14px]">
                    <span className="bg-navy-900 text-surface inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold">
                      {i + 1}
                    </span>
                    <span className="text-muted pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
              <p className="text-muted border-border mt-4 border-t pt-3 text-[13px]">
                Skema awal: komisi 10% dari booking online. Walk-in tunai tidak dipotong.
              </p>
            </Card>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
