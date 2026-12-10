/** Daftar tab Dashboard Mitra (server dan klien sama-sama memakainya). */
export const TAB_MITRA = [
  { id: 'jadwal', label: 'Jadwal & check-in' },
  { id: 'antrian', label: 'Antrian konfirmasi' },
  { id: 'booking', label: 'Semua booking' },
  { id: 'lapangan', label: 'Lapangan & harga' },
  { id: 'pembayaran', label: 'Pembayaran' },
  { id: 'profil', label: 'Profil venue & foto' },
] as const;

export type TabMitra = (typeof TAB_MITRA)[number]['id'];
