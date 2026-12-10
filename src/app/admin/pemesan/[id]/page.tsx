import Link from 'next/link';
import { notFound } from 'next/navigation';
import { hapusDataPemesanAction, lihatKontakAction } from '@/app/admin/actions';
import { DialogAksi, KontakSamaran } from '@/components/admin/aksi';
import { Topbar } from '@/components/admin/topbar';
import { Badge, GagalMuat, Konten, Panel, Tabel, Td, Th } from '@/components/admin/visual';
import { tanggalJam } from '@/lib/jadwal';
import { ambilDetailPemesan } from '@/lib/admin/data';
import { muat, wajibAdminPenuh } from '@/lib/admin/halaman';
import { formatAngka, formatTanggalPendek, formatWaktu } from '@/lib/admin/rentang';
import { formatRupiah } from '@/lib/format';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LABEL_EVENT: Record<string, string> = {
  page_view: 'Membuka halaman',
  search: 'Mencari venue',
  filter_apply: 'Memakai filter',
  venue_view: 'Melihat venue',
  slot_select: 'Memilih jam',
  checkout_start: 'Mengisi data pemesan',
  booking_submit: 'Mengajukan booking',
  wa_click: 'Membuka WhatsApp konfirmasi',
  booking_confirmed: 'Booking dikonfirmasi',
  booking_paid: 'Booking lunas',
  booking_cancel: 'Booking batal',
};

export default async function DetailPemesanPage({ params }: { params: Promise<{ id: string }> }) {
  await wajibAdminPenuh();
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const hasil = await muat(ambilDetailPemesan(id));

  if (!hasil.ok) {
    if (/tidak ditemukan/i.test(hasil.pesan)) notFound();
    return (
      <>
        <Topbar judul="Detail pemesan" />
        <Konten>
          <GagalMuat pesan={hasil.pesan} />
        </Konten>
      </>
    );
  }

  const { profil, booking, jalur } = hasil.data;
  const dihapus = profil.dihapus;

  return (
    <>
      <Topbar
        judul={dihapus ? 'Pemesan (data dihapus)' : profil.nama}
        keterangan={`Pemesan sejak ${formatWaktu(profil.dibuat_pada)}`}
        aksi={
          <Link href="/admin/pemesan/daftar" className="text-[14px] font-semibold text-blue-600 hover:underline">
            ‹ Daftar pemesan
          </Link>
        }
      />
      <Konten>
        <div className="grid gap-5 lg:grid-cols-12">
          <Panel judul="Profil" className="lg:col-span-4">
            <dl className="space-y-3 text-[14px]">
              <div>
                <dt className="text-muted text-[12px] font-semibold">Kontak</dt>
                <dd className="mt-0.5">
                  {dihapus ? (
                    <span className="text-muted">Dihapus {formatWaktu(profil.dihapus_pada)}</span>
                  ) : (
                    <KontakSamaran
                      wa={profil.wa_samaran}
                      email={profil.email_samaran}
                      lihat={lihatKontakAction.bind(null, profil.id)}
                    />
                  )}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <dt className="text-muted text-[12px] font-semibold">Booking lunas</dt>
                  <dd className="font-display text-[20px] font-bold tabular-nums">
                    {formatAngka(profil.booking_lunas)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted text-[12px] font-semibold">Total belanja</dt>
                  <dd className="font-display text-[20px] font-bold tabular-nums">
                    {formatRupiah(profil.total_belanja)}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-muted text-[12px] font-semibold">Akun</dt>
                <dd>{profil.punya_akun ? 'Punya akun pemain' : 'Tamu (tanpa akun)'}</dd>
              </div>
            </dl>
            {!dihapus ? (
              <div className="border-border mt-5 border-t pt-4">
                <p className="text-muted mb-2 text-[12px]">
                  Atas permintaan pemesan (UU PDP). Nama, WhatsApp, dan email dihapus; booking tetap ada
                  untuk laporan keuangan.
                </p>
                <DialogAksi
                  label="Hapus data pribadi"
                  variantPemicu="danger"
                  bahaya
                  judul="Hapus data pribadi pemesan?"
                  isi={
                    <>
                      <p>
                        Nama, nomor WhatsApp, dan email <strong>{profil.nama}</strong> akan dihapus permanen.
                        Riwayat booking tetap tersimpan tanpa identitas.
                      </p>
                      <p className="text-danger font-semibold">Tindakan ini tidak bisa dibatalkan.</p>
                    </>
                  }
                  alasan="Alasan penghapusan"
                  ketikUlang="HAPUS"
                  konfirmasi="Hapus permanen"
                  sukses="Data pribadi pemesan dihapus."
                  aksi={hapusDataPemesanAction.bind(null, profil.id)}
                  testId="hapus-data-pemesan"
                />
              </div>
            ) : null}
          </Panel>

          <Panel judul="Riwayat booking" keterangan={`${formatAngka(booking.length)} booking`} className="lg:col-span-8">
            {booking.length ? (
              <Tabel minLebar={720}>
                <thead>
                  <tr>
                    <Th>Kode</Th>
                    <Th>Venue</Th>
                    <Th>Jadwal</Th>
                    <Th>Status</Th>
                    <Th angka>Total</Th>
                  </tr>
                </thead>
                <tbody>
                  {booking.map((b) => (
                    <tr key={b.kode} className="border-border border-t">
                      <Td>
                        <Link href={`/admin/booking/${b.kode}`} className="font-mono font-semibold text-blue-600 hover:underline">
                          {b.kode}
                        </Link>
                      </Td>
                      <Td>
                        {b.venue}
                        <span className="text-muted block text-[12px]">{b.lapangan}</span>
                      </Td>
                      <Td>{tanggalJam(b.tanggal, b.jam_mulai, b.durasi_jam)}</Td>
                      <Td>
                        <Badge status={b.status} />
                      </Td>
                      <Td angka>{formatRupiah(b.total)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Tabel>
            ) : (
              <p className="text-muted py-6 text-center text-[14px]">Belum ada booking.</p>
            )}
          </Panel>
        </div>

        <Panel
          judul="Jalur sebelum booking"
          keterangan="Kunjungan dari sesi yang sama dengan booking (hanya bila pemesan mengizinkan pencatatan)"
        >
          {jalur.length ? (
            <ol className="border-border relative ml-2 space-y-3 border-l pl-5">
              {jalur.map((j, i) => (
                <li key={`${j.waktu}-${i}`} className="relative text-[14px]">
                  <span aria-hidden className="bg-navy-600 absolute top-1.5 -left-[25px] h-2 w-2 rounded-full" />
                  <span className="text-muted text-[12px] tabular-nums">{formatWaktu(j.waktu)}</span>
                  <p className="text-ink font-semibold">
                    {LABEL_EVENT[j.event] ?? j.event}
                    {j.venue ? <span className="font-normal"> · {j.venue}</span> : null}
                  </p>
                  <p className="text-muted text-[12px]">
                    {[j.path, j.sumber && `sumber ${j.sumber}`, j.perangkat].filter(Boolean).join(' · ')}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-muted py-6 text-center text-[14px]">
              Tidak ada jejak kunjungan (pemesan menolak pencatatan atau booking dibuat pengelola).
            </p>
          )}
          {profil.booking_pertama ? (
            <p className="text-muted mt-3 text-[12px]">
              Booking pertama {formatTanggalPendek(profil.booking_pertama)}, terakhir{' '}
              {profil.booking_terakhir ? formatTanggalPendek(profil.booking_terakhir) : '–'}.
            </p>
          ) : null}
        </Panel>
      </Konten>
    </>
  );
}
