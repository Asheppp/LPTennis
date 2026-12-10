import Link from 'next/link';
import { headers } from 'next/headers';
import { ambilProfilSesi } from '@/lib/auth/sesi';
import { addDaysToWibDateString, getWibTodayString } from '@/lib/timezone';
import {
  ambilAntrian,
  ambilBookingList,
  ambilFasilitas,
  ambilJadwal,
  ambilLapangan,
  ambilPembayaran,
  ambilPencairanMitra,
  ambilProfilVenue,
  ambilRingkasan,
  ambilTeksWa,
  ambilVenueMitra,
} from '@/lib/mitra/data';
import { Card } from '@/components/ui/card';
import { DashboardMitra } from '@/components/mitra/dashboard-mitra';
import { TAB_MITRA, type TabMitra } from '@/lib/mitra/tab';
import { TabJadwal } from '@/components/mitra/tab-jadwal';
import { TabAntrian } from '@/components/mitra/tab-antrian';
import { TabBooking } from '@/components/mitra/tab-booking';
import { TabPembayaran } from '@/components/mitra/tab-pembayaran';
import { TabLapangan } from '@/components/mitra/tab-lapangan';
import { TabProfil } from '@/components/mitra/tab-profil';

export const dynamic = 'force-dynamic';

interface Cari {
  venue?: string;
  tab?: string;
  tanggal?: string;
  dari?: string;
  sampai?: string;
}

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

function tanggalValid(nilai: string | undefined, cadangan: string): string {
  if (!nilai || !POLA_TANGGAL.test(nilai)) return cadangan;
  const d = new Date(`${nilai}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? cadangan : nilai;
}

export default async function MitraPage({ searchParams }: { searchParams: Promise<Cari> }) {
  const sp = await searchParams;
  const profil = await ambilProfilSesi();
  if (!profil) return null;

  let venues;
  try {
    venues = await ambilVenueMitra();
  } catch (err) {
    console.error('[mitra] gagal memuat venue:', err);
    return (
      <Bingkai nama={profil.nama}>
        <Card className="p-6 text-center">
          <p className="text-ink text-[15px] font-semibold">Gagal memuat data venue.</p>
          <p className="text-muted mt-1 text-[13px]">
            Periksa koneksi lalu muat ulang halaman. Bila berulang, hubungi admin LP Tennis.
          </p>
        </Card>
      </Bingkai>
    );
  }

  if (venues.length === 0) {
    return (
      <Bingkai nama={profil.nama}>
        <Card className="p-6 text-center">
          <h1 className="font-display text-ink text-[22px] font-extrabold">Belum ada venue</h1>
          <p className="text-muted mt-2 text-[14px]">
            Akun ini belum terhubung ke venue mana pun. Hubungi admin LP Tennis untuk menambahkan
            akses pengelolaan.
          </p>
          <Link href="/" className="mt-4 inline-flex font-semibold text-blue-600 hover:underline">
            Kembali ke beranda
          </Link>
        </Card>
      </Bingkai>
    );
  }

  const venue = venues.find((v) => v.id === sp.venue) ?? venues[0]!;
  const tab: TabMitra = TAB_MITRA.some((t) => t.id === sp.tab) ? (sp.tab as TabMitra) : 'jadwal';
  const hariIni = getWibTodayString();
  const tanggal = tanggalValid(sp.tanggal, hariIni);
  const dari = tanggalValid(sp.dari, addDaysToWibDateString(hariIni, -6));
  const sampai = tanggalValid(sp.sampai, hariIni);
  const [awal, akhir] = dari <= sampai ? [dari, sampai] : [sampai, dari];
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host') ?? 'localhost:3000'}`;

  const { children, galat } = await muatTab({
    tab,
    venueId: venue.id,
    tanggal,
    dari: awal,
    sampai: akhir,
    venue,
    origin,
  });

  return (
    <DashboardMitra
      nama={profil.nama}
      venues={venues}
      venue={venue}
      tab={tab}
      tanggal={tanggal}
      dari={awal}
      sampai={akhir}
    >
      {galat ? (
        <Card className="p-6 text-center">
          <p className="text-ink text-[15px] font-semibold">Gagal memuat data.</p>
          <p className="text-muted mt-1 text-[13px]">{galat}</p>
        </Card>
      ) : (
        children
      )}
    </DashboardMitra>
  );
}

async function muatTab(opts: {
  tab: TabMitra;
  venueId: string;
  tanggal: string;
  dari: string;
  sampai: string;
  origin: string;
  venue: Awaited<ReturnType<typeof ambilVenueMitra>>[number];
}): Promise<{ children: React.ReactNode; galat?: string }> {
  const { tab, venueId, tanggal, dari, sampai, venue, origin } = opts;
  try {
    if (tab === 'antrian') {
      const [antrian, teksWa] = await Promise.all([ambilAntrian(venueId), ambilTeksWa()]);
      return {
        children: <TabAntrian venue={venue} antrian={antrian} teksWa={teksWa} origin={origin} />,
      };
    }
    if (tab === 'booking') {
      const booking = await ambilBookingList(venueId, dari, sampai);
      return {
        children: <TabBooking venue={venue} booking={booking} dari={dari} sampai={sampai} />,
      };
    }
    if (tab === 'pembayaran') {
      const [pembayaran, pencairan] = await Promise.all([
        ambilPembayaran(venueId, dari, sampai),
        ambilPencairanMitra(venueId),
      ]);
      return {
        children: (
          <TabPembayaran
            venue={venue}
            pembayaran={pembayaran}
            pencairan={pencairan}
            dari={dari}
            sampai={sampai}
          />
        ),
      };
    }
    if (tab === 'lapangan') {
      const lapangan = await ambilLapangan(venueId);
      return { children: <TabLapangan venueId={venueId} lapangan={lapangan} /> };
    }
    if (tab === 'profil') {
      const [profil, fasilitas] = await Promise.all([ambilProfilVenue(venueId), ambilFasilitas()]);
      if (!profil) return { children: null, galat: 'Profil venue tidak ditemukan.' };
      return { children: <TabProfil profil={profil} fasilitas={fasilitas} /> };
    }
    const [jadwal, ringkasan] = await Promise.all([
      ambilJadwal(venueId, tanggal),
      ambilRingkasan(venueId, tanggal),
    ]);
    return {
      children: <TabJadwal venue={venue} jadwal={jadwal} ringkasan={ringkasan} />,
    };
  } catch (err) {
    console.error(`[mitra] gagal memuat tab ${tab}:`, err);
    return {
      children: null,
      galat: 'Coba muat ulang halaman. Bila berulang, hubungi admin LP Tennis.',
    };
  }
}

function Bingkai({ nama, children }: { nama: string; children: React.ReactNode }) {
  return (
    <main id="main-content" className="lp-container py-12">
      <p className="text-muted mb-2 text-[13px] font-semibold">Dashboard Mitra · {nama}</p>
      {children}
    </main>
  );
}
