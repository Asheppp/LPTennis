import { FormPengaturan } from '@/components/admin/form-pengaturan';
import { Topbar } from '@/components/admin/topbar';
import { GagalMuat, Konten } from '@/components/admin/visual';
import { ambilPengaturan } from '@/lib/admin/data';
import { muat, wajibAdminPenuh } from '@/lib/admin/halaman';

export const dynamic = 'force-dynamic';

export default async function PengaturanAdminPage() {
  await wajibAdminPenuh();
  const hasil = await muat(ambilPengaturan());
  return (
    <>
      <Topbar
        judul="Pengaturan"
        keterangan="Nomor WhatsApp admin, instruksi pembayaran, template pesan, dan batas waktu booking."
      />
      <Konten>
        {hasil.ok ? (
          <FormPengaturan
            awal={Object.fromEntries(
              Object.entries(hasil.data).map(([k, v]) => [k, typeof v === 'number' ? v : typeof v === 'string' ? v : ''] as const),
            )}
          />
        ) : (
          <GagalMuat pesan={hasil.pesan} />
        )}
      </Konten>
    </>
  );
}
