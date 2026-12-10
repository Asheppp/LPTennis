import { NextResponse } from 'next/server';
import { ambilProfilSesi } from '@/lib/auth/sesi';
import { ambilProfilPemain } from '@/lib/store/akun-pemain';

/**
 * Status sesi ringan untuk header dan halaman klien. Untuk pemain aktif, sertakan profil singkat
 * (nama, email, noWa) agar form booking bisa terisi otomatis tanpa membuat halaman venue dinamis.
 */
export async function GET() {
  const profil = await ambilProfilSesi();
  if (!profil || !profil.aktif) {
    return NextResponse.json({ user: null }, { headers: { 'cache-control': 'no-store' } });
  }

  let autofill: { nama: string; email: string; noWa: string | null } | null = null;
  if (profil.peran === 'pemain') {
    try {
      const p = await ambilProfilPemain();
      autofill = { nama: p.nama, email: p.email, noWa: p.no_wa };
    } catch {
      autofill = { nama: profil.nama, email: profil.email, noWa: null };
    }
  }

  return NextResponse.json(
    {
      user: { nama: profil.nama, peran: profil.peran, autofill },
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
