import { createHash } from 'node:crypto';
import { z } from 'zod';
import { bacaUserAgent } from '@/lib/analytics/perangkat';
import { normalisasiSumber } from '@/lib/analytics/sumber';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSupabasePublicEnv } from '@/lib/supabase/env';

/**
 * Penerima event kunjungan dari browser (PRD-ADMIN §5.2). Browser tidak pernah menulis langsung
 * ke `analytics_events`: route ini memvalidasi, membuang bot, membatasi laju, lalu menulis dengan
 * secret key. Alamat IP tidak disimpan.
 */

export const runtime = 'nodejs';

const EVENT_BROWSER = [
  'page_view',
  'search',
  'filter_apply',
  'venue_view',
  'slot_select',
  'checkout_start',
] as const;

const skema = z.object({
  nama_event: z.enum(EVENT_BROWSER),
  path: z.string().max(500).optional(),
  visitor_id: z.string().uuid(),
  session_id: z.string().uuid(),
  venue_id: z.string().uuid().optional(),
  properti: z
    .record(
      z.string().max(40),
      z.union([z.string().max(200), z.number().finite(), z.boolean(), z.null()]),
    )
    .refine((nilai) => Object.keys(nilai).length <= 15, 'Terlalu banyak properti.')
    .optional(),
  referrer: z.string().max(1000).optional(),
  utm_source: z.string().max(120).optional(),
  utm_medium: z.string().max(120).optional(),
  utm_campaign: z.string().max(120).optional(),
});

function balasan(status = 204): Response {
  return new Response(null, { status });
}

function dikecualikan(path: string): boolean {
  return (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    path === '/mitra' ||
    path.startsWith('/mitra/') ||
    path.startsWith('/api/')
  );
}

function bersihTeks(nilai: string | undefined, maks: number): string | null {
  if (!nilai) return null;
  const bersih = nilai
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, maks);
  return bersih || null;
}

function hostSitus(request: Request): string | null {
  const host =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() ||
    request.headers.get('host')?.trim();
  if (!host) return null;
  return host.toLowerCase().replace(/:\d+$/, '');
}

function kotaPengunjung(request: Request): string | null {
  const nfGeo = request.headers.get('x-nf-geo');
  if (!nfGeo) return null;
  try {
    const data = JSON.parse(Buffer.from(nfGeo, 'base64').toString('utf8')) as {
      city?: unknown;
    };
    return typeof data.city === 'string' ? bersihTeks(data.city, 80) : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request): Promise<Response> {
  const panjang = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(panjang) && panjang > 4096) return balasan(413);

  const info = bacaUserAgent(request.headers.get('user-agent'));
  if (info.bot) return balasan();

  let isi: unknown;
  try {
    isi = await request.json();
  } catch {
    return balasan(400);
  }

  const hasil = skema.safeParse(isi);
  if (!hasil.success) return balasan(400);
  const data = hasil.data;

  const path = data.path ?? '/';
  if (!path.startsWith('/') || dikecualikan(path)) return balasan();

  // Tanpa Supabase (mode prototipe), pencatatan dilewati tanpa mengganggu halaman.
  if (!getSupabasePublicEnv() || !process.env.SUPABASE_SECRET_KEY?.trim()) return balasan();

  try {
    const db = createSupabaseAdminClient();

    // 120 event per menit per visitor_id (PRD-ADMIN §5.2). Kuncinya hash, bukan ID mentah.
    const kunci = createHash('sha256')
      .update(`track|${data.visitor_id}|${process.env.SUPABASE_SECRET_KEY}`)
      .digest('hex');
    const { data: lolos, error: batasError } = await db.rpc('cek_batas_permintaan', {
      p_kunci: kunci,
      p_batas: 120,
      p_jendela_detik: 60,
    });
    if (batasError) {
      console.error('[track] batas permintaan gagal:', batasError.message);
      return balasan();
    }
    if (lolos === false) return balasan(429);

    const { sumber, domain } = normalisasiSumber({
      utmSource: data.utm_source,
      referrer: data.referrer,
      hostSitus: hostSitus(request),
    });

    const { error } = await db.from('analytics_events').insert({
      nama_event: data.nama_event,
      path,
      visitor_id: data.visitor_id,
      session_id: data.session_id,
      venue_id: data.venue_id ?? null,
      referrer_domain: domain,
      utm_source: bersihTeks(data.utm_source, 120),
      utm_medium: bersihTeks(data.utm_medium, 120),
      utm_campaign: bersihTeks(data.utm_campaign, 120),
      sumber,
      perangkat: info.perangkat,
      browser: info.browser,
      kota: kotaPengunjung(request),
      properti: data.properti ?? {},
    });
    if (error) console.error('[track] gagal menyimpan event:', error.message);
  } catch (err) {
    // Statistik bersifat pelengkap: kegagalan tidak boleh terlihat oleh pengunjung.
    console.error('[track] error:', err instanceof Error ? err.message : 'tidak diketahui');
  }

  return balasan();
}
