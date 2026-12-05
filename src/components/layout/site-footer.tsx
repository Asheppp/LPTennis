import Link from 'next/link';
import { LpLogo } from '@/components/brand/lp-logo';
import { ResetDemoButton } from './reset-demo-button';

/**
 * Footer situs sesuai DESIGN.md bagian 1 & 6.1.
 */
export function SiteFooter() {
  return (
    <footer className="dark-surface border-navy-600 bg-navy-900 text-surface mt-auto border-t">
      <div className="lp-container py-10">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <LpLogo tone="dark" size="header" />
            <p className="text-muted-dark mt-3 text-[14px] leading-relaxed">
              Platform pencarian dan booking lapangan tenis di Kota Semarang. Cek jadwal kosong
              secara langsung dan pesan tanpa perlu menunggu balas chat.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div>
              <h2 className="text-surface text-[13px] font-bold tracking-wide uppercase">Pemain</h2>
              <ul className="text-muted-dark mt-3 flex flex-col gap-2 text-[14px]">
                <li>
                  <Link href="/#daftar-venue" className="hover:text-surface">
                    Cari Lapangan
                  </Link>
                </li>
                <li>
                  <Link href="/#cara-booking" className="hover:text-surface">
                    Cara Booking
                  </Link>
                </li>
                <li>
                  <Link href="/#malam-ini" className="hover:text-surface">
                    Kosong Malam Ini
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-surface text-[13px] font-bold tracking-wide uppercase">Mitra</h2>
              <ul className="text-muted-dark mt-3 flex flex-col gap-2 text-[14px]">
                <li>
                  <Link href="/daftar-venue" className="hover:text-surface">
                    Daftarkan Venue
                  </Link>
                </li>
                <li>
                  <Link href="/mitra" className="hover:text-surface">
                    Dashboard Mitra
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-surface text-[13px] font-bold tracking-wide uppercase">Sistem</h2>
              <ul className="text-muted-dark mt-3 flex flex-col gap-2 text-[14px]">
                <li>
                  <Link href="/styleguide" className="hover:text-surface">
                    Panduan Desain
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="border-navy-600 mt-8 flex flex-col items-start justify-between gap-3 border-t pt-6 sm:flex-row sm:items-center">
          <p className="text-muted-dark max-w-xl text-[13px] leading-relaxed">
            Prototipe tugas tanpa server: harga, jadwal, foto, dan booking adalah data contoh yang
            disimpan di browser ini. Tidak ada uang yang ditagih.
          </p>
          <ResetDemoButton tone="dark" />
        </div>

        <div className="text-muted-dark mt-6 flex flex-col items-start justify-between gap-2 text-[13px] sm:flex-row sm:items-center">
          <p>© 2026 LP Tennis</p>
          <p>Kota Semarang · Zona waktu WIB (Asia/Jakarta)</p>
        </div>
      </div>
    </footer>
  );
}
