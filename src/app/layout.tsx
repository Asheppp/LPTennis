import type { Metadata } from 'next';
import { Inter, Kanit, Plus_Jakarta_Sans } from 'next/font/google';
import { PrototypeBanner } from '@/components/layout/prototype-banner';
import { Toaster } from '@/components/ui/toast';
import { PROTOTYPE_BANNER_SCRIPT } from '@/lib/store/banner';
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

export const metadata: Metadata = {
  title: 'LP Tennis — Booking Lapangan Tenis di Semarang',
  description:
    'Cari, bandingkan jadwal kosong, dan booking lapangan tenis di seluruh venue Kota Semarang tanpa perlu chat admin.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${plusJakartaSans.variable} ${inter.variable} ${kanitItalic.variable}`}
      // Skrip banner menambah atribut data-proto-banner sebelum hydration.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PROTOTYPE_BANNER_SCRIPT }} />
      </head>
      <body className="bg-bg text-ink flex min-h-dvh flex-col font-sans">
        <a
          href="#main-content"
          className="focus:rounded-control focus:bg-navy-900 focus:text-surface sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold"
        >
          Langsung ke konten utama
        </a>
        <PrototypeBanner />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
