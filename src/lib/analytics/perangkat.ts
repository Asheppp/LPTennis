/**
 * Membaca user agent untuk kolom `perangkat` dan `browser` di `analytics_events`
 * (PRD-ADMIN §5.2). Bot/crawler dibuang oleh route handler `/api/track`.
 */

export type Perangkat = 'hp' | 'tablet' | 'desktop';

export interface InfoUserAgent {
  bot: boolean;
  perangkat: Perangkat;
  browser: string;
}

const POLA_BOT =
  /(bot|crawler|spider|scrap|slurp|bingpreview|facebookexternalhit|headlesschrome|phantomjs|curl\/|wget\/|python-requests|python-urllib|axios\/|node-fetch|go-http-client|ahrefs|semrush|pingdom|uptime|lighthouse)/i;

const POLA_TABLET = /(ipad|tablet|playbook|silk|kindle|android(?!.*mobile))/i;
const POLA_HP = /(iphone|ipod|android|blackberry|bb10|windows phone|opera mini|mobile)/i;

export function bacaUserAgent(userAgent: string | null | undefined): InfoUserAgent {
  const ua = userAgent?.trim() ?? '';
  if (!ua || POLA_BOT.test(ua)) {
    return { bot: true, perangkat: 'desktop', browser: 'Lainnya' };
  }

  const perangkat: Perangkat = POLA_TABLET.test(ua) ? 'tablet' : POLA_HP.test(ua) ? 'hp' : 'desktop';

  let browser = 'Lainnya';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera\//i.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser\//i.test(ua)) browser = 'Samsung Internet';
  else if (/Firefox\/|FxiOS\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\/|CriOS\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && /Version\//i.test(ua)) browser = 'Safari';

  return { bot: false, perangkat, browser };
}
