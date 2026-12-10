import Link from 'next/link';
import { setujuiPengajuanAction, tolakPengajuanAction } from '@/app/admin/actions';
import { DialogAksi } from '@/components/admin/aksi';
import { Topbar } from '@/components/admin/topbar';
import { Badge, GagalMuat, Konten } from '@/components/admin/visual';
import { ambilPengajuan } from '@/lib/admin/data';
import { ambilTeks, muat, type ParamHalaman, wajibAdminPenuh } from '@/lib/admin/halaman';
import { formatWaktu } from '@/lib/admin/rentang';
import { cn } from '@/lib/format';

export const dynamic = 'force-dynamic';

const TAB = [
  { nilai: 'menunggu', label: 'Menunggu' },
  { nilai: 'disetujui', label: 'Disetujui' },
  { nilai: 'ditolak', label: 'Ditolak' },
  { nilai: 'semua', label: 'Semua' },
] as const;

export default async function PengajuanPage({ searchParams }: { searchParams: Promise<ParamHalaman> }) {
  await wajibAdminPenuh();
  const sp = await searchParams;
  const mentah = ambilTeks(sp, 'status') ?? 'menunggu';
  const status = TAB.some((t) => t.nilai === mentah) ? mentah : 'menunggu';
  const hasil = await muat(ambilPengajuan(status === 'semua' ? null : status));

  return (
    <>
      <Topbar
        judul="Pengajuan venue"
        keterangan="Setujui untuk membuat venue draf dan mengundang pemilik sebagai mitra lewat email."
      />
      <Konten>
        <nav aria-label="Status pengajuan" className="flex flex-wrap gap-2">
          {TAB.map((t) => (
            <Link
              key={t.nilai}
              href={t.nilai === 'menunggu' ? '/admin/pengajuan' : `/admin/pengajuan?status=${t.nilai}`}
              aria-current={status === t.nilai ? 'page' : undefined}
              className={cn(
                'rounded-pill inline-flex min-h-[36px] items-center border px-4 text-[13px] font-semibold pointer-coarse:min-h-[44px]',
                status === t.nilai ? 'bg-navy-900 border-navy-900 text-white' : 'border-border-strong text-ink bg-white',
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        {!hasil.ok ? (
          <GagalMuat pesan={hasil.pesan} />
        ) : hasil.data.length === 0 ? (
          <p className="border-border text-muted rounded-[14px] border bg-white p-8 text-center text-[14px]">
            {status === 'menunggu' ? 'Tidak ada pengajuan yang menunggu ditinjau.' : 'Belum ada pengajuan.'}
          </p>
        ) : (
          <ul className="grid gap-4 lg:grid-cols-2">
            {hasil.data.map((p) => (
              <li key={p.id} className="border-border rounded-[14px] border bg-white p-4 sm:p-5" data-testid="kartu-pengajuan">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-ink text-[16px] font-bold">{p.nama_venue}</h2>
                    <p className="text-muted text-[13px]">
                      {p.kecamatan} · diajukan {formatWaktu(p.dibuat_pada)}
                    </p>
                  </div>
                  <Badge status={p.status} />
                </div>
                <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[14px]">
                  <dt className="text-muted">Pemilik</dt>
                  <dd className="text-ink">{p.nama_pemilik}</dd>
                  <dt className="text-muted">WhatsApp</dt>
                  <dd className="text-ink tabular-nums">{p.no_wa}</dd>
                  <dt className="text-muted">Email</dt>
                  <dd className="text-ink break-all">{p.email}</dd>
                  <dt className="text-muted">Alamat</dt>
                  <dd className="text-ink">{p.alamat}</dd>
                  <dt className="text-muted">Lapangan</dt>
                  <dd className="text-ink">{p.jumlah_lapangan ?? '–'}</dd>
                  {p.catatan ? (
                    <>
                      <dt className="text-muted">Catatan</dt>
                      <dd className="text-ink">{p.catatan}</dd>
                    </>
                  ) : null}
                </dl>
                {p.status === 'menunggu' ? (
                  <div className="border-border mt-4 flex flex-wrap gap-2 border-t pt-3">
                    <DialogAksi
                      label="Setujui"
                      variantPemicu="primary"
                      judul={`Setujui ${p.nama_venue}?`}
                      isi={
                        <>
                          <p>
                            Venue draf dibuat dengan {p.jumlah_lapangan ?? 1} lapangan, lalu{' '}
                            <strong className="break-all">{p.email}</strong> diundang sebagai mitra lewat email.
                          </p>
                          <p className="text-muted text-[13px]">
                            Venue belum tampil di katalog sampai statusnya diubah dari Draf di halaman Venue.
                          </p>
                        </>
                      }
                      konfirmasi="Setujui & undang"
                      sukses="Pengajuan disetujui dan undangan dikirim."
                      aksi={setujuiPengajuanAction.bind(null, p.id)}
                      testId="setujui-pengajuan"
                    />
                    <DialogAksi
                      label="Tolak"
                      judul={`Tolak ${p.nama_venue}?`}
                      isi={<p>Alasan disimpan di catatan pengajuan. Kabari pemilik lewat WhatsApp.</p>}
                      alasan="Alasan penolakan"
                      konfirmasi="Tolak pengajuan"
                      sukses="Pengajuan ditolak."
                      bahaya
                      aksi={tolakPengajuanAction.bind(null, p.id)}
                    />
                  </div>
                ) : (
                  <p className="text-muted border-border mt-4 border-t pt-3 text-[13px]">
                    Ditinjau {formatWaktu(p.ditinjau_pada)}
                    {p.ditinjau_oleh ? ` oleh ${p.ditinjau_oleh}` : ''}
                    {p.venue_slug ? (
                      <>
                        {' · '}
                        <Link href="/admin/venue" className="font-semibold text-blue-600 hover:underline">
                          Lihat venue draf
                        </Link>
                      </>
                    ) : null}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Konten>
    </>
  );
}
