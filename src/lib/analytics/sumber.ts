/**
 * Normalisasi sumber kunjungan (PRD-ADMIN §4): dari `utm_source` bila ada, lalu dari domain
 * referrer. Dipakai route handler `/api/track` dan nanti RPC rekap admin, supaya angka di semua
 * halaman memakai kategori yang sama.
 */

export const SUMBER_KUNJUNGAN = [
  'Google',
  'Instagram',
  'WhatsApp',
  'Facebook',
  'TikTok',
  'Lainnya',
  'Langsung',
] as const;

export type SumberKunjungan = (typeof SUMBER_KUNJUNGAN)[number];

export interface HasilNormalisasiSumber {
  sumber: SumberKunjungan;
  /** Domain referrer tanpa `www.`, atau `null` bila tidak ada/tidak valid. */
  domain: string | null;
}

/** Domain referrer tanpa `www.` (huruf kecil). `null` bila referrer kosong/tidak valid. */
export function domainDariReferrer(referrer: string | null | undefined): string | null {
  const bersih = referrer?.trim();
  if (!bersih) return null;
  try {
    const url = new URL(bersih);
    if (!/^https?:$/.test(url.protocol)) return null;
    return rapikanDomain(url.hostname);
  } catch {
    // Sebagian browser hanya mengirim "google.com" tanpa skema.
    if (!/^[\w.-]+\.[a-z]{2,}$/i.test(bersih)) return null;
    return rapikanDomain(bersih);
  }
}

function rapikanDomain(hostname: string): string | null {
  const domain = hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
  return domain || null;
}

function samaAtauSubdomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function sumberDariDomain(host: string): SumberKunjungan {
  if (/^google\.[a-z.]+$/.test(host)) return 'Google';
  if (['instagram.com', 'ig.me'].some((d) => samaAtauSubdomain(host, d))) return 'Instagram';
  if (['whatsapp.com', 'whatsapp.net', 'wa.me'].some((d) => samaAtauSubdomain(host, d))) {
    return 'WhatsApp';
  }
  if (['facebook.com', 'fb.com', 'fb.me', 'messenger.com'].some((d) => samaAtauSubdomain(host, d))) {
    return 'Facebook';
  }
  if (samaAtauSubdomain(host, 'tiktok.com')) return 'TikTok';
  return 'Lainnya';
}

function sumberDariUtm(utm: string): SumberKunjungan {
  const nilai = utm.trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (['google', 'googleads', 'adwords', 'gads'].includes(nilai)) return 'Google';
  if (['instagram', 'ig', 'instagramads', 'igads', 'insta'].includes(nilai)) return 'Instagram';
  if (['whatsapp', 'wa', 'whatsappads', 'waba'].includes(nilai)) return 'WhatsApp';
  if (['facebook', 'fb', 'meta', 'facebookads', 'fbads', 'messenger'].includes(nilai)) {
    return 'Facebook';
  }
  if (['tiktok', 'tt', 'tiktokads'].includes(nilai)) return 'TikTok';
  return 'Lainnya';
}

export interface InputNormalisasiSumber {
  utmSource?: string | null;
  referrer?: string | null;
  /** Host situs sendiri; referrer dari host ini dianggap "Langsung". */
  hostSitus?: string | null;
}

/**
 * Klasifikasi satu kunjungan. `utm_source` selalu menang; referrer hanya dipakai bila UTM tidak
 * ada. Referrer internal (navigasi di situs sendiri) dianggap "Langsung" agar tidak tercatat
 * sebagai sumber lain.
 */
export function normalisasiSumber({
  utmSource,
  referrer,
  hostSitus,
}: InputNormalisasiSumber): HasilNormalisasiSumber {
  const domain = domainDariReferrer(referrer);
  const hostSendiri = hostSitus?.trim().toLowerCase().replace(/:\d+$/, '') ?? '';

  const utm = utmSource?.trim();
  if (utm) return { sumber: sumberDariUtm(utm), domain };

  if (!domain) return { sumber: 'Langsung', domain: null };
  if (hostSendiri && samaAtauSubdomain(domain, hostSendiri)) {
    return { sumber: 'Langsung', domain: null };
  }
  return { sumber: sumberDariDomain(domain), domain };
}
