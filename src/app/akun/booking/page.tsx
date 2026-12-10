import { redirect } from 'next/navigation';

/**
 * "Booking Saya" dari prototipe digantikan Cek pesanan (kode booking + nomor WhatsApp), karena
 * pemain booking tanpa akun (PRD 1.2). Riwayat booking untuk akun pemain menyusul di Tahap 7.
 */
export default function BookingSayaPage() {
  redirect('/cek-pesanan');
}
