// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { bacaUserAgent } from '@/lib/analytics/perangkat';
import { domainDariReferrer, normalisasiSumber } from '@/lib/analytics/sumber';

describe('normalisasi sumber kunjungan', () => {
  it('memakai utm_source lebih dulu, termasuk variasi penulisan', () => {
    expect(normalisasiSumber({ utmSource: 'instagram' }).sumber).toBe('Instagram');
    expect(normalisasiSumber({ utmSource: 'IG_ads' }).sumber).toBe('Instagram');
    expect(normalisasiSumber({ utmSource: 'google-ads' }).sumber).toBe('Google');
    expect(normalisasiSumber({ utmSource: 'wa' }).sumber).toBe('WhatsApp');
    expect(normalisasiSumber({ utmSource: 'meta' }).sumber).toBe('Facebook');
    expect(normalisasiSumber({ utmSource: 'tiktok' }).sumber).toBe('TikTok');
    expect(normalisasiSumber({ utmSource: 'newsletter' }).sumber).toBe('Lainnya');
  });

  it('memakai domain referrer bila utm_source tidak ada', () => {
    expect(normalisasiSumber({ referrer: 'https://www.google.com/search?q=tenis' }).sumber).toBe(
      'Google',
    );
    expect(normalisasiSumber({ referrer: 'https://l.instagram.com/' }).sumber).toBe('Instagram');
    expect(normalisasiSumber({ referrer: 'https://wa.me/628123' }).sumber).toBe('WhatsApp');
    expect(normalisasiSumber({ referrer: 'https://m.facebook.com/' }).sumber).toBe('Facebook');
    expect(normalisasiSumber({ referrer: 'https://www.tiktok.com/@lp' }).sumber).toBe('TikTok');
    expect(normalisasiSumber({ referrer: 'https://contoh.id/artikel' }).sumber).toBe('Lainnya');
  });

  it('menganggap kunjungan langsung tanpa referrer dan referrer internal', () => {
    expect(normalisasiSumber({}).sumber).toBe('Langsung');
    expect(normalisasiSumber({ referrer: 'bukan-url' }).sumber).toBe('Langsung');
    expect(
      normalisasiSumber({ referrer: 'https://lptennis.id/venue/x', hostSitus: 'lptennis.id' })
        .sumber,
    ).toBe('Langsung');
  });

  it('menyimpan domain referrer tanpa www', () => {
    expect(domainDariReferrer('https://www.instagram.com/p/abc')).toBe('instagram.com');
    expect(domainDariReferrer('google.com')).toBe('google.com');
    expect(domainDariReferrer('')).toBeNull();
  });
});

describe('pembacaan user agent', () => {
  it('mengenali desktop Chrome', () => {
    const info = bacaUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    );
    expect(info).toEqual({ bot: false, perangkat: 'desktop', browser: 'Chrome' });
  });

  it('mengenali HP, tablet, Edge, Firefox, dan Samsung Internet', () => {
    expect(
      bacaUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
      ),
    ).toMatchObject({ perangkat: 'hp', browser: 'Safari' });

    expect(
      bacaUserAgent(
        'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1',
      ),
    ).toMatchObject({ perangkat: 'tablet', browser: 'Safari' });

    expect(
      bacaUserAgent(
        'Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      ),
    ).toMatchObject({ perangkat: 'tablet', browser: 'Chrome' });

    expect(
      bacaUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0',
      ),
    ).toMatchObject({ perangkat: 'desktop', browser: 'Edge' });

    expect(
      bacaUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0',
      ),
    ).toMatchObject({ perangkat: 'desktop', browser: 'Firefox' });

    expect(
      bacaUserAgent(
        'Mozilla/5.0 (Linux; Android 13; SM-A536E) AppleWebKit/537.36 SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36',
      ),
    ).toMatchObject({ perangkat: 'hp', browser: 'Samsung Internet' });
  });

  it('membuang bot dan crawler', () => {
    expect(bacaUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toMatchObject({ bot: true });
    expect(bacaUserAgent('Mozilla/5.0 HeadlessChrome/126.0.0.0')).toMatchObject({ bot: true });
    expect(bacaUserAgent('curl/8.4.0')).toMatchObject({ bot: true });
    expect(bacaUserAgent('')).toMatchObject({ bot: true });
  });
});
