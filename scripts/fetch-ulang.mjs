/**
 * `fetch` yang mengulang permintaan bila gagal karena jaringan (koneksi putus, timeout, DNS),
 * hingga 3 kali dengan jeda bertambah. Respons HTTP apa pun (termasuk 4xx/5xx) tidak diulang,
 * jadi penolakan dari server tetap langsung terlihat.
 *
 * Hanya untuk skrip seed dan tes yang berjalan dari laptop ke proyek Supabase (koneksi rumahan
 * kadang putus sesaat). Aplikasi tidak memakai ini.
 */
export function fetchDenganUlang(percobaan = 3, jedaMs = 800) {
  return async function fetchUlang(input, init) {
    let galatTerakhir;
    for (let ke = 1; ke <= percobaan; ke++) {
      try {
        return await fetch(input, init);
      } catch (galat) {
        galatTerakhir = galat;
        if (ke < percobaan) await new Promise((r) => setTimeout(r, jedaMs * ke));
      }
    }
    const sebab = galatTerakhir?.cause;
    const rincian = [sebab?.code, sebab?.message].filter(Boolean).join(': ');
    throw new TypeError(
      `Gagal terhubung ke Supabase setelah ${percobaan} kali mencoba${rincian ? ` (${rincian})` : ''}. Periksa koneksi internet.`,
      { cause: galatTerakhir },
    );
  };
}
