import 'server-only';
import { cache } from 'react';
import { getSupabasePublicEnv } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** Peran akun sesuai `profiles.peran` (PRD §3). */
export type Peran = 'pemain' | 'mitra' | 'admin' | 'pemantau';

export interface ProfilSesi {
  id: string;
  email: string;
  nama: string;
  peran: Peran;
  aktif: boolean;
}

const PERAN_DIKENAL: Peran[] = ['pemain', 'mitra', 'admin', 'pemantau'];

/**
 * Profil pengguna yang sedang masuk (sesi Supabase di cookie), atau `null` bila belum masuk
 * maupun Supabase belum dikonfigurasi. Dibungkus `cache` supaya satu request cukup sekali
 * memanggil Auth dan membaca `profiles`.
 */
export const ambilProfilSesi = cache(async (): Promise<ProfilSesi | null> => {
  if (!getSupabasePublicEnv()) return null;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: profil } = await supabase
    .from('profiles')
    .select('nama, peran, aktif')
    .eq('id', user.id)
    .maybeSingle();

  const peran = (profil?.peran ?? 'pemain') as Peran;
  return {
    id: user.id,
    email: user.email ?? '',
    nama: profil?.nama?.trim() || user.email?.split('@')[0] || 'Pengguna',
    peran: PERAN_DIKENAL.includes(peran) ? peran : 'pemain',
    aktif: profil?.aktif ?? true,
  };
});

/** Halaman beranda tiap peran setelah masuk. */
export function berandaUntukPeran(peran: Peran): string {
  if (peran === 'admin') return '/admin';
  if (peran === 'mitra') return '/mitra';
  return '/';
}

/** Admin boleh membuka semua halaman mitra (untuk bantuan operasional). */
export function bolehKelolaMitra(peran: Peran): boolean {
  return peran === 'mitra' || peran === 'admin';
}
