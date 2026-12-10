import 'server-only';
import { formatRentangJam } from '@/lib/booking-wa';
import { formatRupiah } from '@/lib/format';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { formatWibDateLabel, getWibTodayString } from '@/lib/timezone';
import { ambilNotifier, type HasilKirim } from './notifier';
import { pesanETiket } from './pesan';

/**
 * Kirim e-tiket ke email pemesan setelah booking lunas (simulasi). Pemanggil wajib sudah
 * memastikan pengguna berhak atas booking ini (mis. `mark_paid` berhasil dengan sesinya).
 * Tidak pernah melempar: kegagalan notifikasi tidak boleh membatalkan pelunasan.
 */
export async function kirimETiket(kode: string, origin: string): Promise<HasilKirim | null> {
  try {
    const db = createSupabaseAdminClient();
    const { data: b } = await db
      .from('bookings')
      .select(
        'kode, akses_token, tanggal, total, status, customers(nama, email), venues(nama), courts(nama), booking_slots(jam)',
      )
      .eq('kode', kode)
      .maybeSingle();
    if (!b || b.status !== 'lunas') return null;
    const email = b.customers?.email;
    if (!email) return null;
    const jam = (b.booking_slots ?? []).map((s) => s.jam).sort((x, y) => x - y);
    const pesan = pesanETiket('email', email, {
      kode: b.kode,
      nama: b.customers?.nama ?? 'Pemain',
      venue: b.venues?.nama ?? '',
      lapangan: b.courts?.nama ?? '',
      tanggalLabel: formatWibDateLabel(b.tanggal, getWibTodayString()).fullLabel,
      jamLabel: jam[0] === undefined ? '-' : formatRentangJam(jam[0], jam.length),
      total: formatRupiah(b.total),
      tautan: `${origin}/tiket/${b.kode}?t=${b.akses_token}`,
    });
    return await ambilNotifier('email').kirim(pesan);
  } catch (err) {
    console.error(
      '[notifikasi] e-tiket gagal disiapkan:',
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}
