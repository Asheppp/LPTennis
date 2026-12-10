import { redirect } from 'next/navigation';

/** Riwayat booking akun pemain kini berada di halaman utama `/akun` (PRD F-12). */
export default function BookingSayaPage() {
  redirect('/akun');
}
