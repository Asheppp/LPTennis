'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { ambilProfilSesi } from '@/lib/auth/sesi';
import { ambilNotifier } from '@/lib/notifikasi/notifier';
import { pesanKodeWa } from '@/lib/notifikasi/pesan';
import { buatKodeWa, lepasWa, tautkanWa, ubahNamaPemain } from '@/lib/store/akun-pemain';
import { cekBatasPermintaan } from '@/lib/store/booking-wa-server';

export type HasilAkun<T = object> = ({ ok: true } & T) | { ok: false; pesan: string };

const PESAN: Record<string, string> = {
  BELUM_MASUK: 'Sesi login habis. Masuk ulang.',
  TIDAK_BERHAK: 'Fitur ini hanya untuk akun pemain.',
  DATA_PEMESAN_TIDAK_VALID: 'Nomor WhatsApp tidak valid. Contoh: 0812-3456-7890.',
  TERLALU_SERING: 'Terlalu banyak permintaan kode. Tunggu sebentar lalu coba lagi.',
  WA_SUDAH_DITAUTKAN: 'Nomor ini sudah tertaut ke akun lain.',
  KODE_KEDALUWARSA: 'Kode tidak berlaku lagi. Minta kode baru.',
};

function gagal(err: unknown): { ok: false; pesan: string } {
  const e = err as { kode?: string; message?: string };
  const kode = e?.kode ?? e?.message ?? '';
  if (PESAN[kode]) return { ok: false, pesan: PESAN[kode] };
  console.error('[akun] aksi gagal:', kode);
  return { ok: false, pesan: 'Terjadi gangguan. Coba lagi sebentar lagi.' };
}

async function wajibPemain() {
  const profil = await ambilProfilSesi();
  if (!profil || !profil.aktif) throw { kode: 'BELUM_MASUK' };
  if (profil.peran !== 'pemain') throw { kode: 'TIDAK_BERHAK' };
  return profil;
}

/**
 * Kirim kode verifikasi ke nomor WA lewat Notifier. Selama Notifier masih simulasi, kode
 * dibalas ke layar dengan label "Mode demo" (CLAUDE.md aturan 5); dengan penyedia WhatsApp
 * sungguhan `kodeDemo` selalu null.
 */
export async function mintaKodeWaAction(
  noWa: string,
): Promise<HasilAkun<{ tujuan: string; kodeDemo: string | null }>> {
  try {
    const profil = await wajibPemain();
    const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'tanpa-ip';
    await cekBatasPermintaan('kodeWa', ip);
    const baris = await buatKodeWa(profil.id, String(noWa ?? ''));
    const hasil = await ambilNotifier('whatsapp').kirim(pesanKodeWa(baris.no_wa, baris.kode));
    return { ok: true, tujuan: hasil.tujuan, kodeDemo: hasil.simulasi ? baris.kode : null };
  } catch (err) {
    return gagal(err);
  }
}

export async function tautkanWaAction(kode: string): Promise<HasilAkun<{ jumlahBooking: number }>> {
  try {
    await wajibPemain();
    const hasil = await tautkanWa(String(kode ?? '').replace(/\D/g, '').slice(0, 6));
    if (!hasil.ok) {
      return {
        ok: false,
        pesan:
          hasil.sisa_percobaan > 0
            ? `Kode salah. Sisa ${hasil.sisa_percobaan} percobaan.`
            : 'Kode salah. Minta kode baru.',
      };
    }
    revalidatePath('/akun', 'layout');
    return { ok: true, jumlahBooking: hasil.jumlah_booking };
  } catch (err) {
    return gagal(err);
  }
}

export async function lepasWaAction(): Promise<HasilAkun> {
  try {
    await wajibPemain();
    await lepasWa();
    revalidatePath('/akun', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}

export async function ubahNamaAction(nama: string): Promise<HasilAkun> {
  try {
    const profil = await wajibPemain();
    const n = String(nama ?? '').trim();
    if (n.length < 2 || n.length > 80) return { ok: false, pesan: 'Nama 2 sampai 80 karakter.' };
    await ubahNamaPemain(profil.id, n);
    revalidatePath('/akun', 'layout');
    return { ok: true };
  } catch (err) {
    return gagal(err);
  }
}
