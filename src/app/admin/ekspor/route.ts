import { NextResponse, type NextRequest } from 'next/server';
import {
  ambilDaftarBooking,
  ambilDaftarPemesan,
  ambilPembayaranAdmin,
  ambilPerformaVenue,
  ambilRincian,
  ambilRingkasan,
  type AngkaPeriode,
  type BarisBooking,
  type BarisPemesan,
  type BarisPembayaran,
} from '@/lib/admin/data';
import { keCsv, namaBerkasCsv, type KolomCsv } from '@/lib/admin/csv';
import { bacaFilter, bacaRentang } from '@/lib/admin/rentang';
import { ambilProfilSesi } from '@/lib/auth/sesi';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Ekspor CSV panel admin (PRD-ADMIN AD-36). Dibuat di server dengan filter yang sama seperti
 * halaman (rentang + filter di query string). Data diambil lewat RPC admin dengan sesi
 * pengguna, jadi pemeriksaan peran tetap di database. Setiap ekspor dicatat di log; ekspor
 * yang memuat data pribadi (nama/kontak pemesan) dicatat sebagai `ekspor_data_pribadi`.
 */

export const dynamic = 'force-dynamic';

const MAKS_BARIS = 20_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

type Param = Record<string, string>;

const JENIS_REKAP = new Set(['ringkasan', 'tren', 'sumber', 'perangkat', 'venue']);

function ambil(sp: URLSearchParams, k: string): string {
  return (sp.get(k) ?? '').trim();
}

/** Ambil semua halaman dari RPC berpaginasi, berhenti di MAKS_BARIS. */
async function semuaHalaman<T>(
  ambilHal: (batas: number, offset: number) => Promise<{ total: number; baris: T[] }>,
  perHal: number,
): Promise<T[]> {
  const hasil: T[] = [];
  for (let offset = 0; offset < MAKS_BARIS; offset += perHal) {
    const { total, baris } = await ambilHal(perHal, offset);
    hasil.push(...baris);
    if (baris.length < perHal || hasil.length >= total) break;
  }
  return hasil.slice(0, MAKS_BARIS);
}

const KPI: Array<{ kunci: keyof AngkaPeriode; label: string }> = [
  { kunci: 'pengunjung_unik', label: 'Pengunjung unik (perkiraan)' },
  { kunci: 'pengunjung_baru', label: 'Pengunjung baru (perkiraan)' },
  { kunci: 'kunjungan', label: 'Kunjungan (perkiraan)' },
  { kunci: 'tampilan_halaman', label: 'Tampilan halaman (perkiraan)' },
  { kunci: 'tampilan_venue', label: 'Tampilan venue (perkiraan)' },
  { kunci: 'booking_diajukan', label: 'Booking diajukan' },
  { kunci: 'booking_dikonfirmasi', label: 'Booking dikonfirmasi' },
  { kunci: 'booking_lunas', label: 'Booking lunas (online)' },
  { kunci: 'booking_hangus', label: 'Booking hangus' },
  { kunci: 'booking_batal', label: 'Booking batal/ditolak' },
  { kunci: 'waktu_respons_menit', label: 'Median waktu respons (menit)' },
  { kunci: 'pemesan_unik', label: 'Pemesan unik' },
  { kunci: 'pemesan_baru', label: 'Pemesan baru' },
  { kunci: 'rata_booking_per_pemesan', label: 'Rata-rata booking per pemesan' },
  { kunci: 'pendapatan', label: 'Pendapatan (Rp)' },
  { kunci: 'rata_nilai_booking', label: 'Rata-rata nilai booking (Rp)' },
  { kunci: 'konversi', label: 'Konversi (%)' },
  { kunci: 'okupansi', label: 'Okupansi (%)' },
];

function balas(csv: string, nama: string): NextResponse {
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${nama}"`,
      'Cache-Control': 'no-store',
    },
  });
}

export async function GET(request: NextRequest) {
  const profil = await ambilProfilSesi();
  if (!profil || !profil.aktif || (profil.peran !== 'admin' && profil.peran !== 'pemantau')) {
    return NextResponse.json({ pesan: 'Ekspor hanya untuk admin LP Tennis.' }, { status: 403 });
  }

  const sp = request.nextUrl.searchParams;
  const param: Param = Object.fromEntries(sp.entries());
  const jenis = ambil(sp, 'jenis');
  // Pemantau hanya boleh mengekspor rekap tanpa data pribadi maupun operasional.
  if (profil.peran === 'pemantau' && !JENIS_REKAP.has(jenis)) {
    return NextResponse.json({ pesan: 'Ekspor ini hanya untuk admin.' }, { status: 403 });
  }
  const r = bacaRentang(param);
  const f = bacaFilter(param);

  let csv: string;
  let nama: string;
  let pribadi = false;
  let jumlah = 0;

  try {
    switch (jenis) {
      case 'ringkasan': {
        const d = await ambilRingkasan(r.dari, r.sampai, f);
        csv = keCsv<{ label: string; a: number | null; b: number | null }>(
          [
            { judul: 'Metrik', nilai: (x) => x.label },
            { judul: `${r.dari} s.d. ${r.sampai}`, nilai: (x) => x.a },
            { judul: `${d.periode_sebelumnya.dari} s.d. ${d.periode_sebelumnya.sampai}`, nilai: (x) => x.b },
          ],
          KPI.map((k) => ({ label: k.label, a: d.saat_ini[k.kunci], b: d.sebelumnya[k.kunci] })),
        );
        jumlah = KPI.length;
        nama = namaBerkasCsv('ringkasan', r.dari, r.sampai);
        break;
      }
      case 'tren': {
        const d = await ambilRingkasan(r.dari, r.sampai, f);
        csv = keCsv(
          [
            { judul: 'Tanggal', nilai: (x) => x.mulai },
            { judul: 'Kunjungan', nilai: (x) => x.kunjungan },
            { judul: 'Pengunjung unik', nilai: (x) => x.pengunjung_unik },
            { judul: 'Tampilan halaman', nilai: (x) => x.tampilan_halaman },
            { judul: 'Booking lunas', nilai: (x) => x.booking_lunas },
            { judul: 'Pendapatan (Rp)', nilai: (x) => x.pendapatan },
          ],
          d.tren,
        );
        jumlah = d.tren.length;
        nama = namaBerkasCsv('tren', r.dari, r.sampai);
        break;
      }
      case 'sumber':
      case 'perangkat': {
        const d = await ambilRincian(r.dari, r.sampai, jenis, f);
        csv = keCsv(
          [
            { judul: jenis === 'sumber' ? 'Sumber' : 'Perangkat', nilai: (x) => x.kunci },
            { judul: 'Kunjungan (perkiraan)', nilai: (x) => x.kunjungan },
            { judul: 'Pengunjung (perkiraan)', nilai: (x) => x.pengunjung },
            { judul: 'Booking lunas', nilai: (x) => x.booking_lunas },
            { judul: 'Konversi (%)', nilai: (x) => x.konversi },
          ],
          d,
        );
        jumlah = d.length;
        nama = namaBerkasCsv(jenis, r.dari, r.sampai);
        break;
      }
      case 'venue': {
        const d = await ambilPerformaVenue(r.dari, r.sampai, f);
        csv = keCsv(
          [
            { judul: 'Venue', nilai: (x) => x.nama },
            { judul: 'Kecamatan', nilai: (x) => x.kecamatan },
            { judul: 'Booking lunas (online)', nilai: (x) => x.booking_lunas },
            { judul: 'Walk-in', nilai: (x) => x.walk_in },
            { judul: 'Jam terjual', nilai: (x) => x.jam_terjual },
            { judul: 'Pendapatan (Rp)', nilai: (x) => x.pendapatan },
            { judul: 'Okupansi (%)', nilai: (x) => x.okupansi },
            { judul: 'Pembatalan', nilai: (x) => x.pembatalan },
          ],
          d,
        );
        jumlah = d.length;
        nama = namaBerkasCsv('venue', r.dari, r.sampai);
        break;
      }
      case 'pemesan': {
        const venue = UUID.test(ambil(sp, 'venue')) ? ambil(sp, 'venue') : null;
        const baris = await semuaHalaman<BarisPemesan>(
          (batas, offset) =>
            ambilDaftarPemesan({
              cari: ambil(sp, 'cari').slice(0, 100),
              venue,
              urut: ambil(sp, 'urut') || 'terakhir',
              batas,
              offset,
            }),
          100,
        );
        // Kontak lengkap hanya bila diminta (?pribadi=1); dibaca lewat RLS admin.
        const lengkap = ambil(sp, 'pribadi') === '1';
        const kontak = new Map<string, { no_wa: string | null; email: string | null }>();
        if (lengkap && baris.length) {
          const supabase = await createSupabaseServerClient();
          for (let i = 0; i < baris.length; i += 200) {
            const ids = baris.slice(i, i + 200).map((b) => b.id);
            const { data, error } = await supabase.from('customers').select('id, no_wa, email').in('id', ids);
            if (error) throw error;
            for (const c of data ?? []) kontak.set(c.id, { no_wa: c.no_wa, email: c.email });
          }
        }
        const kolom: KolomCsv<BarisPemesan>[] = [
          { judul: 'Nama', nilai: (x) => (x.dihapus ? '(data dihapus)' : x.nama) },
          {
            judul: lengkap ? 'WhatsApp' : 'WhatsApp (disamarkan)',
            nilai: (x) => (lengkap ? kontak.get(x.id)?.no_wa : x.wa_samaran),
          },
          {
            judul: lengkap ? 'Email' : 'Email (disamarkan)',
            nilai: (x) => (lengkap ? kontak.get(x.id)?.email : x.email_samaran),
          },
          { judul: 'Punya akun', nilai: (x) => x.punya_akun },
          { judul: 'Booking total', nilai: (x) => x.booking_total },
          { judul: 'Booking lunas', nilai: (x) => x.booking_lunas },
          { judul: 'Total belanja (Rp)', nilai: (x) => x.total_belanja },
          { judul: 'Booking pertama', nilai: (x) => x.booking_pertama },
          { judul: 'Booking terakhir', nilai: (x) => x.booking_terakhir },
        ];
        csv = keCsv(kolom, baris);
        pribadi = true;
        jumlah = baris.length;
        nama = namaBerkasCsv(lengkap ? 'pemesan-lengkap' : 'pemesan');
        break;
      }
      case 'booking': {
        const status = ambil(sp, 'status');
        const venue = UUID.test(ambil(sp, 'venue')) ? ambil(sp, 'venue') : null;
        const dari = TANGGAL.test(ambil(sp, 'dari')) ? ambil(sp, 'dari') : null;
        const sampai = TANGGAL.test(ambil(sp, 'sampai')) ? ambil(sp, 'sampai') : null;
        const baris = await semuaHalaman<BarisBooking>(
          (batas, offset) =>
            ambilDaftarBooking({
              cari: ambil(sp, 'cari').slice(0, 60),
              status: status ? [status] : [],
              venue,
              dari,
              sampai,
              tanggalDibuat: ambil(sp, 'menurut') === 'dibuat',
              batas,
              offset,
            }),
          200,
        );
        csv = keCsv<BarisBooking>(
          [
            { judul: 'Kode', nilai: (x) => x.kode },
            { judul: 'Status', nilai: (x) => x.status },
            { judul: 'Sumber', nilai: (x) => x.sumber },
            { judul: 'Venue', nilai: (x) => x.venue },
            { judul: 'Lapangan', nilai: (x) => x.lapangan },
            { judul: 'Tanggal main', nilai: (x) => x.tanggal },
            { judul: 'Jam mulai', nilai: (x) => x.jam_mulai },
            { judul: 'Durasi (jam)', nilai: (x) => x.durasi_jam },
            { judul: 'Total (Rp)', nilai: (x) => x.total },
            { judul: 'Pemesan', nilai: (x) => x.pemesan },
            { judul: 'WhatsApp (disamarkan)', nilai: (x) => x.wa_samaran },
            { judul: 'Dibuat (UTC)', nilai: (x) => x.dibuat_pada },
            { judul: 'Check-in (UTC)', nilai: (x) => x.check_in_pada },
          ],
          baris,
        );
        pribadi = true;
        jumlah = baris.length;
        nama = namaBerkasCsv('booking', dari ?? undefined, sampai ?? undefined);
        break;
      }
      case 'pembayaran': {
        const baris = await semuaHalaman<BarisPembayaran>(
          (batas, offset) =>
            ambilPembayaranAdmin({ dari: r.dari, sampai: r.sampai, venue: f.venue[0] ?? null, batas, offset }),
          500,
        );
        csv = keCsv<BarisPembayaran>(
          [
            { judul: 'Dibayar (UTC)', nilai: (x) => x.dibayar_pada },
            { judul: 'Kode booking', nilai: (x) => x.kode },
            { judul: 'Sumber', nilai: (x) => x.sumber },
            { judul: 'Venue', nilai: (x) => x.venue },
            { judul: 'Metode', nilai: (x) => x.metode },
            { judul: 'Referensi', nilai: (x) => x.referensi },
            { judul: 'Jumlah (Rp)', nilai: (x) => x.jumlah },
            { judul: 'Dicatat oleh', nilai: (x) => x.dicatat_oleh },
          ],
          baris,
        );
        jumlah = baris.length;
        nama = namaBerkasCsv('pembayaran', r.dari, r.sampai);
        break;
      }
      default:
        return NextResponse.json({ pesan: 'Jenis ekspor tidak dikenal.' }, { status: 400 });
    }
  } catch (err) {
    console.error('[admin] ekspor gagal:', err instanceof Error ? err.message : err);
    return NextResponse.json({ pesan: 'Ekspor gagal. Coba lagi sebentar lagi.' }, { status: 500 });
  }

  // Catat ekspor. Bila pencatatan gagal, ekspor data pribadi dibatalkan (jejak wajib ada).
  const supabase = await createSupabaseServerClient();
  const filterLog = Object.fromEntries(Object.entries(param).filter(([k]) => k !== 'jenis'));
  const { error: errLog } = await supabase.rpc('admin_catat_log', {
    p_aksi: pribadi ? 'ekspor_data_pribadi' : 'ekspor',
    p_objek: 'ekspor',
    p_objek_id: jenis,
    p_data: { filter: filterLog, jumlah_baris: jumlah },
  });
  if (errLog) {
    console.error('[admin] log ekspor gagal:', errLog.message);
    if (pribadi) {
      return NextResponse.json({ pesan: 'Ekspor dibatalkan karena log gagal dicatat.' }, { status: 500 });
    }
  }

  return balas(csv, nama);
}
