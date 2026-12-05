import type { Metadata } from 'next';
import { LpLogo } from '@/components/brand/lp-logo';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { StyleguideDemo } from '@/components/styleguide/styleguide-demo';
import { Card } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'Panduan Desain & Komponen — LP Tennis',
  description: 'Dokumentasi token desain, tipografi, logo, dan komponen dasar LP Tennis.',
  // Halaman internal: tidak diindeks dan tidak ditautkan dari halaman lain.
  robots: { index: false, follow: false },
};

const COLOR_TOKENS = [
  { name: 'navy-900', bgClass: 'bg-navy-900', role: 'Header, tombol utama, chip aktif, mitra' },
  { name: 'navy-700', bgClass: 'bg-navy-700', role: 'Panel di dalam header (Kosong malam ini)' },
  { name: 'navy-600', bgClass: 'bg-navy-600', role: 'Garis kartu latar gelap, slot terisi hero' },
  { name: 'blue-600', bgClass: 'bg-blue-600', role: 'Link, angka langkah, ikon kecil' },
  { name: 'blue-500', bgClass: 'bg-blue-500', role: 'Wordmark Tennis di latar terang' },
  { name: 'sky-300', bgClass: 'bg-sky-300', role: 'Aksen tombol latar gelap, progress bar' },
  { name: 'sky-100', bgClass: 'bg-sky-100', role: 'Latar metode bayar terpilih' },
  { name: 'ink', bgClass: 'bg-ink', role: 'Teks utama' },
  { name: 'muted', bgClass: 'bg-muted', role: 'Teks sekunder & label' },
  { name: 'muted-dark', bgClass: 'bg-muted-dark', role: 'Teks sekunder di latar gelap' },
  { name: 'bg', bgClass: 'bg-bg border border-border', role: 'Latar halaman' },
  { name: 'surface', bgClass: 'bg-surface border border-border', role: 'Latar kartu' },
  { name: 'border', bgClass: 'bg-border', role: 'Garis kartu' },
  { name: 'border-strong', bgClass: 'bg-border-strong', role: 'Garis input dan tombol sekunder' },
  { name: 'slot-booked', bgClass: 'bg-slot-booked', role: 'Slot terisi' },
  { name: 'slot-prime', bgClass: 'bg-slot-prime', role: 'Slot jam sibuk (prime time)' },
  { name: 'status-paid', bgClass: 'bg-status-paid', role: 'Lunas (papan jadwal)' },
  { name: 'status-wait', bgClass: 'bg-status-wait', role: 'Menunggu bayar' },
  { name: 'status-member', bgClass: 'bg-status-member', role: 'Booking rutin' },
  { name: 'status-blocked', bgClass: 'bg-status-blocked', role: 'Diblokir' },
  { name: 'status-empty', bgClass: 'bg-status-empty border border-border', role: 'Kosong' },
];

const SURFACE_TOKENS = [
  { name: 'surface-hard', bgClass: 'bg-surface-hard', label: 'Hard Court' },
  { name: 'surface-clay', bgClass: 'bg-surface-clay', label: 'Clay' },
  { name: 'surface-grass', bgClass: 'bg-surface-grass', label: 'Rumput Sintetis' },
  { name: 'surface-indoor', bgClass: 'bg-surface-indoor', label: 'Indoor' },
];

const MOTION_TOKENS = [
  { token: '--dur-fast', value: '250 ms', usage: 'Header solid, bar bawah HP, chip' },
  { token: '--dur-base', value: '500 ms', usage: 'Reveal judul & kartu saat scroll, label hero' },
  { token: '--dur-slow', value: '600 ms', usage: 'Judul hero, geseran kartu hero' },
  { token: '--dur-photo', value: '900 ms', usage: 'Crossfade foto hero, foto pertama masuk' },
  { token: '--dur-slide', value: '5.000 ms', usage: 'Lama satu slide hero (progress bar linear)' },
  {
    token: '--stagger-scroll / hero',
    value: '60 ms / 80 ms',
    usage: 'Jeda antar elemen berurutan',
  },
  {
    token: '--ease-out-expo',
    value: 'cubic-bezier(0.22, 1, 0.36, 1)',
    usage: 'Semua gerak masuk & geseran',
  },
  {
    token: '--rise-sm / md / lg',
    value: '8 / 16 / 24 px',
    usage: 'Jarak geser vertikal saat reveal',
  },
];

export default function StyleguidePage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-12">
        <div className="max-w-3xl">
          <p className="text-[13px] font-bold tracking-[2px] text-blue-600 uppercase">
            Tahap 0 · Fondasi Sistem Desain
          </p>
          <h1 className="font-display text-ink mt-2 text-[36px] leading-tight font-extrabold tracking-[-0.5px]">
            Panduan Desain &amp; Komponen LP Tennis
          </h1>
          <p className="text-muted mt-3 text-[16px] leading-relaxed">
            Seluruh token warna, tipografi, radius, durasi gerak, logo, dan komponen dasar diambil
            dari <code className="text-ink">docs/DESIGN.md</code> sebagai variabel CSS &amp; tema
            Tailwind tanpa kode warna hex langsung di komponen.
          </p>
        </div>

        <div className="mt-12 space-y-12">
          {/* 1. Logo */}
          <section aria-labelledby="sg-logo">
            <h2
              id="sg-logo"
              className="font-display text-ink text-[28px] font-extrabold tracking-[-0.5px]"
            >
              1. Logo (Varian A)
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <Card tone="dark" className="dark-surface p-6">
                <p className="text-muted-dark text-[13px] font-semibold">
                  Latar gelap (ikon di dalam kotak bg, header &amp; dashboard)
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-8">
                  <LpLogo tone="dark" size="header" />
                  <LpLogo tone="dark" size="dashboard" />
                </div>
              </Card>

              <Card className="p-6">
                <p className="text-muted text-[13px] font-semibold">
                  Latar terang (ikon tanpa kotak, header &amp; dashboard)
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-8">
                  <LpLogo tone="light" size="header" />
                  <LpLogo tone="light" size="dashboard" />
                </div>
              </Card>
            </div>
          </section>

          {/* 2. Warna */}
          <section aria-labelledby="sg-colors">
            <h2
              id="sg-colors"
              className="font-display text-ink text-[28px] font-extrabold tracking-[-0.5px]"
            >
              2. Token Warna
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {COLOR_TOKENS.map((token) => (
                <Card key={token.name} size="sm" className="flex items-center gap-3 p-3">
                  <span
                    className={`rounded-control h-11 w-11 shrink-0 ${token.bgClass}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="font-display text-ink truncate text-[14px] font-bold">
                      {token.name}
                    </p>
                    <p className="text-muted text-[12px] leading-snug">{token.role}</p>
                  </div>
                </Card>
              ))}
            </div>

            <h3 className="font-display text-ink mt-6 text-[18px] font-bold">
              Warna Permukaan Lapangan
            </h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
              {SURFACE_TOKENS.map((item) => (
                <Card key={item.name} size="sm" className="flex items-center gap-3 p-3">
                  <span
                    className={`rounded-control h-11 w-11 shrink-0 ${item.bgClass}`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-display text-ink text-[14px] font-bold">{item.label}</p>
                    <p className="text-muted text-[12px]">{item.name}</p>
                  </div>
                </Card>
              ))}
            </div>
          </section>

          {/* 3. Tipografi */}
          <section aria-labelledby="sg-type">
            <h2
              id="sg-type"
              className="font-display text-ink text-[28px] font-extrabold tracking-[-0.5px]"
            >
              3. Tipografi
            </h2>
            <Card className="divide-border mt-4 divide-y p-6">
              <div className="pb-4">
                <span className="text-muted text-[12px] font-semibold">
                  Judul Hero · Plus Jakarta Sans 800 · 72 / 48 / 36 px
                </span>
                <p className="font-display text-ink mt-1 text-[36px] leading-none font-extrabold md:text-[48px] lg:text-[72px]">
                  [Venue A]
                </p>
              </div>
              <div className="py-4">
                <span className="text-muted text-[12px] font-semibold">
                  Judul Bagian (h2) · Plus Jakarta Sans 800 · 36 px
                </span>
                <p className="font-display text-ink mt-1 text-[36px] font-extrabold tracking-[-0.5px]">
                  Venue tenis di Semarang
                </p>
              </div>
              <div className="py-4">
                <span className="text-muted text-[12px] font-semibold">
                  Judul Kartu (h3) · Plus Jakarta Sans 700 · 17–20 px
                </span>
                <p className="font-display text-ink mt-1 text-[20px] font-bold">
                  Lapangan Indoor Utama · Hard Court
                </p>
              </div>
              <div className="py-4">
                <span className="text-muted text-[12px] font-semibold">
                  Angka Besar (Harga / KPI) · Plus Jakarta Sans 800 · 22–34 px
                </span>
                <p className="font-display text-ink mt-1 text-[30px] font-extrabold">Rp 150.000</p>
              </div>
              <div className="pt-4">
                <span className="text-muted text-[12px] font-semibold">
                  Body · Inter 400 · 14–16 px
                </span>
                <p className="text-ink mt-1 max-w-2xl text-[15px] leading-relaxed">
                  Pilih tanggal, lapangan, dan jam yang masih kosong. Harga off-peak dan prime time
                  dihitung langsung oleh server dalam zona waktu WIB (Asia/Jakarta).
                </p>
              </div>
            </Card>
          </section>

          {/* 4. Radius, Jarak & Gerak */}
          <section aria-labelledby="sg-tokens">
            <h2
              id="sg-tokens"
              className="font-display text-ink text-[28px] font-extrabold tracking-[-0.5px]"
            >
              4. Radius &amp; Token Gerak
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card className="p-6">
                <h3 className="font-display text-ink text-[18px] font-bold">Bentuk &amp; Radius</h3>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-card-lg border-border-strong bg-bg border p-3 text-[13px]">
                    <p className="text-ink font-bold">card-lg</p>
                    <p className="text-muted">18 px</p>
                  </div>
                  <div className="rounded-card border-border-strong bg-bg border p-3 text-[13px]">
                    <p className="text-ink font-bold">card</p>
                    <p className="text-muted">16 px</p>
                  </div>
                  <div className="rounded-card-sm border-border-strong bg-bg border p-3 text-[13px]">
                    <p className="text-ink font-bold">card-sm</p>
                    <p className="text-muted">14 px</p>
                  </div>
                  <div className="rounded-logo-box border-border-strong bg-bg border p-3 text-[13px]">
                    <p className="text-ink font-bold">logo-box</p>
                    <p className="text-muted">12 px</p>
                  </div>
                  <div className="rounded-control border-border-strong bg-bg border p-3 text-[13px]">
                    <p className="text-ink font-bold">control</p>
                    <p className="text-muted">10 px</p>
                  </div>
                  <div className="rounded-pill border-border-strong bg-bg border p-3 text-[13px]">
                    <p className="text-ink font-bold">pill</p>
                    <p className="text-muted">999 px</p>
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <h3 className="font-display text-ink text-[18px] font-bold">Token Gerak (9.1)</h3>
                <div className="relative mt-3 overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-border text-muted border-b">
                        <th className="py-2 pr-3 font-semibold">Token</th>
                        <th className="py-2 pr-3 font-semibold">Nilai</th>
                        <th className="py-2 font-semibold">Pemakaian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-border divide-y">
                      {MOTION_TOKENS.map((row) => (
                        <tr key={row.token}>
                          <td className="text-ink py-2 pr-3 font-mono text-[12px] font-semibold">
                            {row.token}
                          </td>
                          <td className="text-ink py-2 pr-3 whitespace-nowrap">{row.value}</td>
                          <td className="text-muted py-2">{row.usage}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          </section>

          {/* 5. Komponen Dasar Interaktif */}
          <section aria-labelledby="sg-components">
            <h2
              id="sg-components"
              className="font-display text-ink mb-4 text-[28px] font-extrabold tracking-[-0.5px]"
            >
              5. Komponen Dasar
            </h2>
            <StyleguideDemo />
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
