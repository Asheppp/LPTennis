/**
 * Kode TOTP (RFC 6238: HMAC-SHA1, 6 digit, 30 detik) dari rahasia base32. Dipakai skrip dan
 * tes untuk login admin yang wajib verifikasi dua langkah (Tahap 7). Bukan untuk browser.
 */
import { createHmac } from 'node:crypto';

const ABJAD = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Ubah base32 (RFC 4648, tanpa padding) ke byte. */
export function base32KeByte(teks) {
  const bersih = String(teks).toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bit = '';
  for (const c of bersih) bit += ABJAD.indexOf(c).toString(2).padStart(5, '0');
  const hasil = [];
  for (let i = 0; i + 8 <= bit.length; i += 8) hasil.push(Number.parseInt(bit.slice(i, i + 8), 2));
  return Buffer.from(hasil);
}

export function kodeTotp(rahasia, waktuMs = Date.now(), langkah = 30, digit = 6) {
  const penghitung = Math.floor(waktuMs / 1000 / langkah);
  const pesan = Buffer.alloc(8);
  pesan.writeBigUInt64BE(BigInt(penghitung));
  const hmac = createHmac('sha1', base32KeByte(rahasia)).update(pesan).digest();
  const geser = hmac[hmac.length - 1] & 0x0f;
  const angka =
    ((hmac[geser] & 0x7f) << 24) |
    (hmac[geser + 1] << 16) |
    (hmac[geser + 2] << 8) |
    hmac[geser + 3];
  return String(angka % 10 ** digit).padStart(digit, '0');
}

/**
 * Naikkan sesi klien Supabase ke AAL2 memakai faktor TOTP terverifikasi dan rahasianya.
 * Melempar error bila akun belum punya faktor TOTP.
 */
export async function verifikasiTotp(klien, rahasia) {
  const { data, error } = await klien.auth.mfa.listFactors();
  if (error) throw error;
  const faktor = data.totp.find((f) => f.status === 'verified');
  if (!faktor) throw new Error('Akun belum punya faktor TOTP. Jalankan npm run db:seed:totp.');
  const { error: errVerif } = await klien.auth.mfa.challengeAndVerify({
    factorId: faktor.id,
    code: kodeTotp(rahasia),
  });
  if (errVerif) throw errVerif;
}
