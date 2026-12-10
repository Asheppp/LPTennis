import { RevealOnScroll } from '@/components/motion/reveal-on-scroll';
import { Card } from '@/components/ui/card';

const STEPS = [
  {
    number: '01',
    title: 'Pilih area & tanggal',
    desc: 'Cari lapangan tenis di kecamatan Semarang yang paling dekat dari lokasi kamu dan cek jam kosong.',
  },
  {
    number: '02',
    title: 'Bandingkan info venue',
    desc: 'Lihat foto lapangan, permukaan (hard court, clay, atau rumput sintetis), parkir, dan fasilitas sebelum berangkat.',
  },
  {
    number: '03',
    title: 'Booking & konfirmasi WA',
    desc: 'Pilih jam mulai dan durasi (1–4 jam), isi nama dan nomor WhatsApp, lalu tekan Booking Sekarang. Jamnya ditahan, lalu kirim konfirmasi ke admin lewat WhatsApp.',
  },
  {
    number: '04',
    title: 'Scan QR & main',
    desc: 'Bayar sesuai instruksi admin di WhatsApp. Setelah lunas, link e-tiket berisi QR dikirim. Tunjukkan saat datang ke venue.',
  },
];

/**
 * Bagian "Cara booking" 4 langkah di beranda (DESIGN.md §6.1 #5).
 */
export function HowItWorksSection() {
  return (
    <section
      id="cara-booking"
      aria-labelledby="cara-booking-heading"
      className="border-border bg-surface border-t py-16"
    >
      <div className="lp-container">
        <RevealOnScroll>
          <div className="max-w-2xl">
            <h2
              id="cara-booking-heading"
              className="font-display text-ink text-[30px] leading-tight font-extrabold tracking-[-0.5px] sm:text-[36px]"
            >
              Cara booking lapangan
            </h2>
            <p className="text-muted mt-2 text-[15px]">
              Cek jadwal kosong dan perkiraan harga langsung di website, lalu selesaikan konfirmasi
              dan pembayaran lewat WhatsApp.
            </p>
          </div>
        </RevealOnScroll>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <RevealOnScroll key={step.number} delayMs={index * 60} className="flex">
              <Card size="sm" className="bg-bg w-full p-5">
                <span className="font-display text-[24px] font-extrabold text-blue-600">
                  {step.number}
                </span>
                <h3 className="font-display text-ink mt-2 text-[18px] font-bold">{step.title}</h3>
                <p className="text-muted mt-1.5 text-[14px] leading-relaxed">{step.desc}</p>
              </Card>
            </RevealOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}
