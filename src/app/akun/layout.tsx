import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Booking Saya — LP Tennis',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
