import type { Metadata } from 'next';
import { Inter, Kanit, Plus_Jakarta_Sans } from 'next/font/google';
import { Analitik } from '@/components/analytics/analitik';
import { KatalogProvider } from '@/components/data/katalog-provider';
import { Toaster } from '@/components/ui/toast';
import { muatKatalogVenue } from '@/lib/store/katalog-server';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const kanitItalic = Kanit({
  subsets: ['latin'],
  weight: ['500', '600'],
  style: ['italic'],
  variable: '--font-kanit',
  display: 'swap',
});

const SITE_TITLE = 'LP Tennis — Booking Lapangan Tenis di Semarang';
const SITE_DESCRIPTION =
  'Cari, bandingkan jadwal kosong, dan booking lapangan tenis di seluruh venue Kota Semarang tanpa perlu chat admin.';
const OG_IMAGE = {
  url: '/og.png',
  width: 1200,
  height: 630,
  alt: 'LP Tennis: booking lapangan tenis di Semarang',
};

export const metadata: Metadata = {
  // Opsional: isi NEXT_PUBLIC_SITE_URL saat build agar URL gambar pratinjau memakai domain
  // hosting. Tanpa itu, build tetap jalan dan memakai http://localhost:3000.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'LP Tennis',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
};

/**
 * Halaman dirender statis lalu diperbarui paling lambat setiap 60 detik (ISR), jadi perubahan data
 * venue/harga di Supabase muncul di website tanpa build ulang.
 */
export const revalidate = 60;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const katalog = await muatKatalogVenue();
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${plusJakartaSans.variable} ${inter.variable} ${kanitItalic.variable}`}
    >
      <body className="bg-bg text-ink flex min-h-dvh flex-col font-sans">
        <a
          href="#main-content"
          className="focus:rounded-control focus:bg-navy-900 focus:text-surface sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold"
        >
          Langsung ke konten utama
        </a>
        <KatalogProvider katalog={katalog}>
          {children}
          <Toaster />
          <Analitik />
        </KatalogProvider>
      </body>
    </html>
  );
}
