// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getClaims = vi.fn();
vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { getClaims } }),
}));

const { proxy } = await import('@/proxy');

function request(path: string) {
  return new NextRequest(new URL(path, 'http://localhost:3000'));
}

describe('proxy: sesi Supabase dan perlindungan /mitra, /admin', () => {
  beforeEach(() => {
    getClaims.mockReset();
    getClaims.mockResolvedValue({ data: null, error: null });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('tanpa konfigurasi Supabase tidak mengunci apa pun (mode prototipe)', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');
    const res = await proxy(request('/admin/'));
    expect(res.headers.get('location')).toBeNull();
    expect(getClaims).not.toHaveBeenCalled();
  });

  describe('dengan konfigurasi Supabase', () => {
    beforeEach(() => {
      vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:59999');
      vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_uji');
    });

    it('belum login: /akun, /admin, dan /mitra diarahkan ke /masuk dengan callbackUrl internal', async () => {
      for (const [path, peran] of [
        ['/akun/', 'pemain'],
        ['/admin/', 'admin'],
        ['/admin/pengajuan/', 'admin'],
        ['/mitra/', 'mitra'],
      ] as const) {
        const res = await proxy(request(path));
        expect(res.status).toBe(307);
        const location = new URL(res.headers.get('location')!);
        expect(location.pathname).toBe('/masuk/');
        expect(location.searchParams.get('callbackUrl')).toBe(path);
        expect(location.searchParams.get('perlu')).toBe(peran);
      }
    });

    it('halaman publik tetap terbuka walau belum login', async () => {
      for (const path of ['/', '/venue/onosant-tennis-court/', '/masuk/', '/administrasi/']) {
        const res = await proxy(request(path));
        expect(res.headers.get('location')).toBeNull();
      }
    });

    it('sudah login: /admin diteruskan', async () => {
      getClaims.mockResolvedValue({ data: { claims: { sub: 'user-1' } }, error: null });
      const res = await proxy(request('/admin/'));
      expect(res.headers.get('location')).toBeNull();
    });
  });
});
