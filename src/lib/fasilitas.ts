export interface ItemFasilitas {
  slug: string;
  nama: string;
}

/**
 * Daftar slug fasilitas yang diizinkan di kolom `venues.fasilitas` (harus sama dengan constraint
 * `venues_fasilitas_check` di database).
 */
export const DAFTAR_FASILITAS: readonly ItemFasilitas[] = [
  { slug: 'parkir-mobil', nama: 'Parkir Mobil' },
  { slug: 'parkir-motor', nama: 'Parkir Motor' },
  { slug: 'toilet-ruang-ganti', nama: 'Toilet & Ruang Ganti' },
  { slug: 'shower', nama: 'Shower' },
  { slug: 'musala', nama: 'Musala' },
  { slug: 'kantin', nama: 'Kantin' },
  { slug: 'sewa-raket', nama: 'Sewa Raket & Bola' },
  { slug: 'lampu-malam', nama: 'Lampu Malam' },
  { slug: 'kursi-tunggu', nama: 'Kursi Tunggu' },
  { slug: 'pelatih', nama: 'Pelatih' },
] as const;

export const SLUG_FASILITAS: ReadonlySet<string> = new Set(DAFTAR_FASILITAS.map((f) => f.slug));
