/** FNV-1a 32-bit: hash string yang stabil, hasilnya sama di server dan browser. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Memilih bilangan bulat dalam rentang [min, max] secara deterministik dari sebuah kunci. */
export function pickInt(key: string, min: number, max: number): number {
  return min + (hashString(key) % (max - min + 1));
}

/** Membulatkan ke kelipatan terdekat (misal harga ke Rp 5.000). */
export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Kode booking 5 karakter, misal `LPT-7K3Q9`. */
export function bookingCodeFromSeed(seed: string): string {
  let h = hashString(seed);
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_ALPHABET[h % CODE_ALPHABET.length];
    // `^` menghasilkan int32 bertanda: `>>> 0` menjaganya tetap positif.
    h = (Math.floor(h / CODE_ALPHABET.length) ^ hashString(`${seed}:${i}`)) >>> 0;
  }
  return `LPT-${code}`;
}
