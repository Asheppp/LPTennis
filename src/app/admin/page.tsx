import Link from 'next/link';
import { ambilProfilSesi } from '@/lib/auth/sesi';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getWibTodayString } from '@/lib/timezone';
import { Card } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

/**
 * Ringkasan admin sementara. Dashboard admin lengkap (verifikasi venue, antrian semua venue,
 * pengaturan) dibangun pada Tahap 6 sesuai docs/PROMPT-SUPABASE.md.
 */
export default async function AdminPage() {
  const profil = await ambilProfilSesi();
  const supabase = await createSupabaseServerClient();
  const hariIni = getWibTodayString();

  const [venueAktif, venueMenunggu, bookingHariIni, antrian, instruksi] = await Promise.all([
    supabase
      .from('venues')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'terverifikasi'),
    supabase.from('venues').select('id', { count: 'exact', head: true }).eq('status', 'menunggu'),
    supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('tanggal', hariIni)
      .in('status', ['menunggu_konfirmasi', 'menunggu_bayar', 'lunas', 'selesai']),
    supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .in('status', ['menunggu_konfirmasi', 'menunggu_bayar']),
    supabase.from('settings').select('nilai').eq('kunci', 'instruksi_bayar').maybeSingle(),
  ]);

  const instruksiBayar = typeof instruksi.data?.nilai === 'string' ? instruksi.data.nilai : '';
  const instruksiBelumDiisi = instruksiBayar.includes('[NAMA BANK]');

  const kartu = [
    { label: 'Venue terverifikasi', nilai: venueAktif.count ?? 0, href: '/#daftar-venue' },
    { label: 'Venue menunggu verifikasi', nilai: venueMenunggu.count ?? 0, href: '#' },
    { label: 'Booking hari ini', nilai: bookingHariIni.count ?? 0, href: '/mitra' },
    { label: 'Antrian konfirmasi/bayar', nilai: antrian.count ?? 0, href: '/mitra?tab=antrian' },
  ];

  return (
    <main id="main-content" className="lp-container space-y-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] font-semibold text-blue-600">Dashboard Admin</p>
          <h1 className="font-display text-ink mt-1 text-[26px] font-extrabold sm:text-[32px]">
            Halo, {profil?.nama ?? 'Admin'}
          </h1>
          <p className="text-muted mt-1 text-[14px]">
            Ringkasan platform hari ini ({hariIni} WIB).
          </p>
        </div>
        <Link href="/mitra" className={buttonVariants({ variant: 'secondary' })}>
          Buka Dashboard Mitra
        </Link>
      </div>

      {instruksiBelumDiisi ? (
        <div
          role="status"
          className="rounded-control text-navy-900 border border-amber-300 bg-amber-100 px-4 py-3 text-[14px] font-medium"
        >
          Instruksi pembayaran masih memakai placeholder <code>[NAMA BANK]</code>. Isi rekening
          resmi di tabel <code>settings</code> (kunci <code>instruksi_bayar</code>) sebelum menerima
          booking sungguhan.
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kartu.map((k) => (
          <Card key={k.label} size="sm" className="p-4">
            <p className="text-muted text-[13px] font-medium">{k.label}</p>
            <p className="font-display text-ink mt-1 text-[26px] font-extrabold">{k.nilai}</p>
            <Link
              href={k.href}
              className="mt-1 inline-flex text-[13px] font-semibold text-blue-600 hover:underline"
            >
              Lihat
            </Link>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h2 className="font-display text-ink text-[18px] font-bold">Yang menyusul di Tahap 6</h2>
        <ul className="text-muted mt-2 list-disc space-y-1 pl-5 text-[14px]">
          <li>Verifikasi venue dan pengelolaan akun mitra.</li>
          <li>Antrian konfirmasi dan pembayaran seluruh venue.</li>
          <li>Pengaturan template WhatsApp, instruksi bayar, dan batas waktu.</li>
        </ul>
      </Card>
    </main>
  );
}
