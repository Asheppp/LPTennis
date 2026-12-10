import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  batalkanBookingAction,
  buatRefundAction,
  checkInAdminAction,
  ubahRefundAction,
} from '@/app/admin/actions';
import { DialogAksi, TombolAksi } from '@/components/admin/aksi';
import { Topbar } from '@/components/admin/topbar';
import { Badge, GagalMuat, Konten, Panel } from '@/components/admin/visual';
import { tanggalJam } from '@/lib/jadwal';
import { ambilDetailBooking } from '@/lib/admin/data';
import { muat, wajibAdminPenuh } from '@/lib/admin/halaman';
import { formatWaktu } from '@/lib/admin/rentang';
import { formatRupiah } from '@/lib/format';
import { getWibTodayString } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

const LABEL_METODE: Record<string, string> = {
  transfer: 'Transfer bank',
  qris: 'QRIS',
  tunai: 'Tunai',
  ewallet: 'E-wallet',
};

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </>
  );
}

export default async function DetailBookingAdminPage({ params }: { params: Promise<{ kode: string }> }) {
  await wajibAdminPenuh();
  const { kode: mentah } = await params;
  const kode = decodeURIComponent(mentah).toUpperCase();
  if (!/^[A-Z0-9-]{4,40}$/.test(kode)) notFound();
  const hasil = await muat(ambilDetailBooking(kode));
  if (!hasil.ok) {
    if (/tidak ditemukan/i.test(hasil.pesan)) notFound();
    return (
      <>
        <Topbar judul={`Booking ${kode}`} />
        <Konten>
          <GagalMuat pesan={hasil.pesan} />
        </Konten>
      </>
    );
  }

  const b = hasil.data;
  const dibayar = b.pembayaran.reduce((n, p) => n + p.jumlah, 0);
  const sudahRefund = b.refund.filter((r) => r.status !== 'ditolak').reduce((n, r) => n + r.jumlah, 0);
  const sisaRefund = Math.max(0, dibayar - sudahRefund);
  const bisaBatal = ['menunggu_konfirmasi', 'menunggu_bayar', 'lunas'].includes(b.status);
  const bisaCheckIn = b.status === 'lunas' && !b.check_in_pada && b.tanggal === getWibTodayString();

  return (
    <>
      <Topbar
        judul={`Booking ${b.kode}`}
        keterangan={`${b.venue.nama} · dibuat ${formatWaktu(b.dibuat_pada)}`}
        aksi={
          <Link href="/admin/booking" className="text-[14px] font-semibold text-blue-600 hover:underline">
            ‹ Semua booking
          </Link>
        }
      />
      <Konten>
        <div className="grid gap-5 lg:grid-cols-12">
          <Panel
            judul="Ringkasan"
            className="lg:col-span-7"
            aksi={<Badge status={b.status} />}
          >
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[14px]">
              <Baris label="Venue">
                <Link href={`/venue/${b.venue.slug}`} target="_blank" className="hover:underline">
                  {b.venue.nama}
                </Link>
              </Baris>
              <Baris label="Lapangan">{b.lapangan}</Baris>
              <Baris label="Jadwal">{tanggalJam(b.tanggal, b.jam_mulai, b.durasi_jam)}</Baris>
              <Baris label="Sumber">{b.sumber === 'walk_in' ? 'Walk-in (dicatat pengelola)' : 'Online'}</Baris>
              <Baris label="Pemesan">
                {b.pemesan ? (
                  <Link href={`/admin/pemesan/${b.pemesan.id}`} className="text-blue-600 hover:underline">
                    {b.pemesan.nama}
                  </Link>
                ) : (
                  '–'
                )}
                {b.pemesan?.wa_samaran ? <span className="text-muted tabular-nums"> · {b.pemesan.wa_samaran}</span> : null}
              </Baris>
              {b.tambahan.length ? (
                <Baris label="Tambahan">
                  {b.tambahan.map((t) => `${t.nama} ×${t.qty}`).join(', ')}
                </Baris>
              ) : null}
              <Baris label="Total">
                <strong className="tabular-nums">{formatRupiah(b.total)}</strong>
                {b.bayar_di_tempat ? <span className="text-muted"> · bayar tunai di venue</span> : null}
              </Baris>
              {b.alasan_batal ? <Baris label="Alasan">{b.alasan_batal}</Baris> : null}
              {b.catatan_admin ? <Baris label="Catatan admin">{b.catatan_admin}</Baris> : null}
            </dl>
            {bisaBatal || bisaCheckIn || sisaRefund > 0 ? (
              <div className="border-border mt-4 flex flex-wrap gap-2 border-t pt-3">
                {bisaCheckIn ? (
                  <TombolAksi aksi={checkInAdminAction.bind(null, b.kode)} sukses={`${b.kode} check-in.`} variant="primary">
                    Check-in
                  </TombolAksi>
                ) : null}
                {sisaRefund > 0 ? (
                  <DialogAksi
                    label="Buat refund"
                    judul={`Refund ${b.kode}`}
                    isi={
                      <p>
                        Sudah dibayar {formatRupiah(dibayar)}; bisa direfund paling banyak{' '}
                        <strong>{formatRupiah(sisaRefund)}</strong>. Refund dicatat sebagai Menunggu lalu
                        diproses manual di halaman Pembayaran &amp; refund (simulasi, tanpa transfer otomatis).
                      </p>
                    }
                    angka={{ label: 'Jumlah refund (Rp)', awal: sisaRefund, maks: sisaRefund }}
                    alasan="Alasan refund"
                    konfirmasi="Catat refund"
                    sukses="Refund dicatat."
                    aksi={buatRefundAction.bind(null, b.kode)}
                  />
                ) : null}
                {bisaBatal ? (
                  <DialogAksi
                    label="Batalkan booking"
                    variantPemicu="danger"
                    bahaya
                    judul={`Batalkan ${b.kode}?`}
                    isi={
                      <>
                        <p>Jam main dilepas dan bisa dibooking orang lain.</p>
                        {b.status === 'lunas' ? (
                          <p>Booking ini sudah lunas: buat refund setelah membatalkan bila uang dikembalikan.</p>
                        ) : null}
                        <p className="text-danger font-semibold">Pembatalan tidak bisa diurungkan.</p>
                      </>
                    }
                    alasan="Alasan pembatalan (tampil di halaman cek pesanan)"
                    konfirmasi="Batalkan booking"
                    sukses={`${b.kode} dibatalkan.`}
                    aksi={batalkanBookingAction.bind(null, b.kode)}
                    testId="batalkan-booking"
                  />
                ) : null}
              </div>
            ) : null}
          </Panel>

          <Panel judul="Linimasa" className="lg:col-span-5">
            <ol className="space-y-2 text-[14px]">
              {[
                ['Diajukan', b.dibuat_pada],
                ['WhatsApp dibuka', b.wa_dibuka_pada],
                ['Dikonfirmasi', b.dikonfirmasi_pada],
                ['Lunas', b.dilunasi_pada],
                ['Check-in', b.check_in_pada],
              ]
                .filter(([, w]) => w)
                .map(([label, w]) => (
                  <li key={label} className="flex justify-between gap-3">
                    <span className="text-ink font-semibold">{label}</span>
                    <span className="text-muted tabular-nums">{formatWaktu(w)}</span>
                  </li>
                ))}
              {b.ditahan_sampai && ['menunggu_konfirmasi', 'menunggu_bayar'].includes(b.status) ? (
                <li className="flex justify-between gap-3">
                  <span className="font-semibold text-amber-800">Ditahan sampai</span>
                  <span className="text-muted tabular-nums">{formatWaktu(b.ditahan_sampai)}</span>
                </li>
              ) : null}
            </ol>
          </Panel>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Panel judul="Pembayaran" keterangan="Dicatat manual oleh pengelola atau admin">
            {b.pembayaran.length ? (
              <ul className="divide-border divide-y text-[14px]">
                {b.pembayaran.map((p) => (
                  <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>
                      <span className="font-semibold">{LABEL_METODE[p.metode] ?? p.metode}</span>
                      {p.referensi ? <span className="text-muted"> · {p.referensi}</span> : null}
                      <span className="text-muted block text-[12px]">
                        {formatWaktu(p.dibayar_pada)}
                        {p.dicatat_oleh ? ` · oleh ${p.dicatat_oleh}` : ''}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatRupiah(p.jumlah)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted py-4 text-center text-[14px]">Belum ada pembayaran.</p>
            )}
          </Panel>
          <Panel judul="Refund">
            {b.refund.length ? (
              <ul className="divide-border divide-y text-[14px]">
                {b.refund.map((r) => (
                  <li key={r.id} className="py-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold tabular-nums">{formatRupiah(r.jumlah)}</span>
                      <Badge status={r.status} />
                    </div>
                    <p className="text-muted text-[13px]">
                      {r.alasan} · {formatWaktu(r.dibuat_pada)}
                    </p>
                    {r.status === 'menunggu' || r.status === 'diproses' ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {r.status === 'menunggu' ? (
                          <TombolAksi aksi={ubahRefundAction.bind(null, r.id, 'diproses')} sukses="Refund diproses.">
                            Tandai diproses
                          </TombolAksi>
                        ) : null}
                        <TombolAksi aksi={ubahRefundAction.bind(null, r.id, 'selesai')} sukses="Refund selesai." variant="primary">
                          Tandai selesai
                        </TombolAksi>
                        <TombolAksi aksi={ubahRefundAction.bind(null, r.id, 'ditolak')} sukses="Refund ditolak." variant="ghost">
                          Tolak
                        </TombolAksi>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted py-4 text-center text-[14px]">Tidak ada refund.</p>
            )}
          </Panel>
        </div>
      </Konten>
    </>
  );
}
