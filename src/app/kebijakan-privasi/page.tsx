import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';

export const metadata: Metadata = {
  title: 'Kebijakan Privasi — LP Tennis',
  description:
    'Data apa yang dicatat LP Tennis, untuk apa, berapa lama, dan cara meminta penghapusan.',
};

const BAGIAN: Array<{ judul: string; isi: React.ReactNode }> = [
  {
    judul: 'Data yang kami minta saat booking',
    isi: (
      <ul className="list-disc space-y-1 pl-5">
        <li>Nama dan nomor WhatsApp (wajib), serta email (opsional).</li>
        <li>Detail booking: venue, lapangan, tanggal, jam, tambahan, dan total.</li>
        <li>
          Catatan pembayaran yang diisi admin setelah menerima pembayaran lewat WhatsApp (metode,
          jumlah, keterangan). Kami tidak menyimpan nomor kartu, PIN, atau data rekening kamu.
        </li>
      </ul>
    ),
  },
  {
    judul: 'Untuk apa data dipakai',
    isi: (
      <ul className="list-disc space-y-1 pl-5">
        <li>Memproses booking: menahan jam, mengonfirmasi ketersediaan, dan mengirim e-tiket.</li>
        <li>
          Menghubungi kamu lewat WhatsApp tentang booking tersebut (konfirmasi, cara bayar,
          perubahan, atau pembatalan).
        </li>
        <li>
          Mengenali pemesan yang sama saat booking lagi (dari nomor WhatsApp), dan mencegah booking
          iseng (maksimal 2 booking belum lunas per nomor).
        </li>
        <li>Rekap internal jumlah booking dan pendapatan per venue.</li>
      </ul>
    ),
  },
  {
    judul: 'Siapa yang bisa melihat',
    isi: (
      <p>
        Data pemesan hanya terlihat oleh admin LP Tennis dan pengelola venue tempat kamu booking.
        Nomor WhatsApp ditampilkan tersamar di layar admin. Halaman konfirmasi dan e-tiket hanya
        bisa dibuka dengan link berisi kode rahasia, atau dengan kode booking + nomor WhatsApp kamu.
      </p>
    ),
  },
  {
    judul: 'Pencatatan kunjungan',
    isi: (
      <p>
        Website dapat mencatat kunjungan secara anonim (halaman yang dibuka, perkiraan kota, jenis
        perangkat) untuk statistik, tanpa menyimpan alamat IP. Kamu bisa menolak pencatatan ini
        lewat pemberitahuan yang muncul saat kunjungan pertama. Data kunjungan mentah disimpan 13
        bulan, setelah itu hanya ringkasan harian.
      </p>
    ),
  },
  {
    judul: 'Berapa lama data disimpan',
    isi: (
      <p>
        Data booking disimpan selama dibutuhkan untuk layanan dan laporan keuangan venue. Kamu bisa
        meminta data pribadimu dihapus kapan saja (lihat di bawah). Setelah dihapus, nama, nomor
        WhatsApp, dan email dikosongkan, sedangkan catatan booking tanpa identitas tetap ada untuk
        laporan.
      </p>
    ),
  },
  {
    judul: 'Hak kamu dan cara meminta penghapusan',
    isi: (
      <p>
        Sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi, kamu bisa meminta salinan,
        perbaikan, atau penghapusan data pribadimu. Kirim permintaan lewat WhatsApp ke admin LP
        Tennis (nomor yang sama dengan konfirmasi booking), sebutkan kode booking dan nomor WhatsApp
        yang dipakai. Permintaan diproses admin dan dicatat di log aktivitas.
      </p>
    ),
  },
];

export default function KebijakanPrivasiPage() {
  return (
    <>
      <SiteHeader mode="solid" />
      <main id="main-content" className="lp-container flex-1 py-10 sm:py-12">
        <article className="mx-auto max-w-2xl">
          <h1 className="font-display text-ink text-[30px] font-extrabold">Kebijakan Privasi</h1>
          <p className="text-muted mt-2 text-[14px]">Berlaku mulai 10 Desember 2026.</p>
          <div className="text-ink mt-6 space-y-7 text-[15px] leading-relaxed">
            {BAGIAN.map((b) => (
              <section key={b.judul}>
                <h2 className="font-display text-[19px] font-bold">{b.judul}</h2>
                <div className="mt-2">{b.isi}</div>
              </section>
            ))}
          </div>
          <p className="text-muted mt-10 text-[14px]">
            Ada pertanyaan tentang booking? Buka{' '}
            <Link href="/cek-pesanan" className="font-semibold text-blue-600 underline">
              Cek pesanan
            </Link>
            .
          </p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
