import { KelolaVenue } from '@/components/admin/kelola-venue';
import { Topbar } from '@/components/admin/topbar';
import { GagalMuat, Konten } from '@/components/admin/visual';
import { ambilVenueAdmin } from '@/lib/admin/data';
import { muat, wajibAdminPenuh } from '@/lib/admin/halaman';

export const dynamic = 'force-dynamic';

export default async function VenueAdminPage() {
  await wajibAdminPenuh();
  const hasil = await muat(ambilVenueAdmin());
  return (
    <>
      <Topbar
        judul="Venue"
        keterangan="Status, verifikasi, booking online, dan venue unggulan. Perubahan tampil di katalog publik paling lambat 60 detik."
      />
      <Konten>{hasil.ok ? <KelolaVenue venues={hasil.data} /> : <GagalMuat pesan={hasil.pesan} />}</Konten>
    </>
  );
}
