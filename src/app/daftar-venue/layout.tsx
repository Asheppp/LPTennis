import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Daftarkan Venue — LP Tennis',
  description: 'Ajukan lapangan tenis kamu di Semarang untuk bergabung sebagai mitra LP Tennis.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
