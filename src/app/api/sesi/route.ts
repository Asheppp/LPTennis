import { NextResponse } from 'next/server';
import { ambilProfilSesi } from '@/lib/auth/sesi';

/** Status sesi ringan untuk header dan halaman klien (tanpa data sensitif). */
export async function GET() {
  const profil = await ambilProfilSesi();
  return NextResponse.json(
    {
      user: profil && profil.aktif ? { nama: profil.nama, peran: profil.peran } : null,
    },
    { headers: { 'cache-control': 'no-store' } },
  );
}
