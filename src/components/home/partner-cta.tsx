import Link from 'next/link';
import { RevealOnScroll } from '@/components/motion/reveal-on-scroll';
import { buttonVariants } from '@/components/ui/button';
import { CheckIcon } from '@/components/ui/icons';

const BENEFITS = [
  {
    title: 'Anti booking ganda',
    desc: 'Booking online dan walk-in dari telepon atau resepsionis tercatat di papan jadwal yang sama.',
  },
  {
    title: 'Atur harga off-peak & prime time',
    desc: 'Tetapkan tarif berbeda untuk hari biasa, akhir pekan, dan jam sibuk per lapangan.',
  },
  {
    title: 'Check-in QR cepat',
    desc: 'Verifikasi pemain yang datang lewat scan QR atau satu klik tombol check-in di dashboard.',
  },
  {
    title: 'Pembayaran & pencairan jelas',
    desc: 'Pantau transaksi lunas, menunggu bayar, hingga status pencairan dana ke rekening venue.',
  },
];

/**
 * Ajakan untuk pemilik lapangan di beranda (DESIGN.md §6.1 #6).
 */
export function PartnerCtaSection() {
  return (
    <section
      id="untuk-mitra"
      aria-labelledby="untuk-mitra-heading"
      className="dark-surface bg-navy-900 text-surface py-16"
    >
      <div className="lp-container grid gap-8 lg:grid-cols-12 lg:items-center">
        <RevealOnScroll className="lg:col-span-5">
          <div>
            <p className="text-[13px] font-semibold tracking-[2px] text-sky-300 uppercase">
              Untuk Pengelola &amp; Pemilik Venue
            </p>
            <h2
              id="untuk-mitra-heading"
              className="font-display text-surface mt-2 text-[30px] leading-tight font-extrabold tracking-[-0.5px] sm:text-[36px]"
            >
              Kelola jadwal lapangan lebih rapi tanpa bentrok
            </h2>
            <p className="text-muted-dark mt-3 text-[15px] leading-relaxed">
              Daftarkan venue tenis kamu di Semarang untuk tampil di pencarian pemain dan dapatkan
              Dashboard Mitra untuk mengatur jadwal harian maupun booking walk-in.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/mitra"
                className={buttonVariants({ variant: 'primary', surface: 'dark' })}
              >
                Buka Dashboard Mitra
              </Link>
              <Link
                href="/daftar"
                className={buttonVariants({ variant: 'secondary', surface: 'dark' })}
              >
                Ajukan Pendaftaran Venue
              </Link>
            </div>
          </div>
        </RevealOnScroll>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          {BENEFITS.map((item, index) => (
            <RevealOnScroll key={item.title} delayMs={index * 60} className="flex">
              <div className="rounded-card-sm border-navy-600 bg-navy-700/80 w-full border p-5">
                <span className="rounded-control inline-flex h-8 w-8 items-center justify-center bg-sky-300/15 text-sky-300">
                  <CheckIcon className="h-4 w-4" />
                </span>
                <h3 className="font-display text-surface mt-3 text-[17px] font-bold">
                  {item.title}
                </h3>
                <p className="text-muted-dark mt-1 text-[14px] leading-relaxed">{item.desc}</p>
              </div>
            </RevealOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}
