import { KelolaAkun } from '@/components/admin/kelola-akun';
import { Topbar } from '@/components/admin/topbar';
import { GagalMuat, Konten } from '@/components/admin/visual';
import { ambilAkun, ambilDaftarVenueRingkas } from '@/lib/admin/data';
import { muat, wajibAdminPenuh } from '@/lib/admin/halaman';
import { ambilProfilSesi } from '@/lib/auth/sesi';

export const dynamic = 'force-dynamic';

export default async function AkunAdminPage() {
  await wajibAdminPenuh();
  const [profil, venues, hasil] = await Promise.all([
    ambilProfilSesi(),
    ambilDaftarVenueRingkas().catch(() => []),
    muat(ambilAkun()),
  ]);
  return (
    <>
      <Topbar
        judul="Akun & mitra"
        keterangan="Peran, status aktif, dan venue yang dikelola tiap akun. Semua perubahan tercatat di log."
      />
      <Konten>
        {hasil.ok ? (
          <KelolaAkun
            akun={hasil.data}
            venues={venues.map((v) => ({ id: v.id, nama: v.nama }))}
            idSaya={profil?.id ?? ''}
          />
        ) : (
          <GagalMuat pesan={hasil.pesan} />
        )}
      </Konten>
    </>
  );
}
