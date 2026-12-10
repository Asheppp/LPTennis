import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSupabasePublicEnv } from '@/lib/supabase/env';

/** Halaman yang wajib login. Peran diperiksa di layout server masing-masing. */
const PROTECTED: Array<{ prefix: string; peran: 'pemain' | 'mitra' | 'admin' }> = [
  { prefix: '/akun', peran: 'pemain' },
  { prefix: '/mitra', peran: 'mitra' },
  { prefix: '/admin', peran: 'admin' },
];

function protectedRoute(pathname: string) {
  return PROTECTED.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
}

/**
 * Menyegarkan sesi Supabase di setiap request dan melindungi /akun, /mitra, dan /admin.
 *
 * Bila Supabase belum dikonfigurasi (`.env.local` kosong), proxy tidak melakukan apa-apa:
 * dashboard masih memakai login dummy sampai Tahap 4 (lihat docs/DECISIONS.md).
 */
export async function proxy(request: NextRequest) {
  const env = getSupabasePublicEnv();
  if (!env) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // Jangan menaruh kode lain di antara pembuatan klien dan getClaims(): getClaims() yang
  // memvalidasi token dan menyegarkan sesi yang hampir kedaluwarsa.
  const { data } = await supabase.auth.getClaims();
  const loggedIn = Boolean(data?.claims?.sub);

  const route = protectedRoute(request.nextUrl.pathname);
  if (route && !loggedIn) {
    const url = request.nextUrl.clone();
    // Garis miring akhir mengikuti trailingSlash di next.config.ts.
    url.pathname = '/masuk/';
    url.search = '';
    // Hanya path internal; /masuk tetap memvalidasinya dengan safeCallbackPath().
    url.searchParams.set('callbackUrl', request.nextUrl.pathname);
    url.searchParams.set('perlu', route.peran);
    const redirect = NextResponse.redirect(url);
    // Bawa cookie sesi yang mungkin baru diperbarui.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  return response;
}

export const config = {
  matcher: [
    // Semua path kecuali aset statis dan gambar.
    '/((?!_next/static|_next/image|favicon.ico|venues/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml)$).*)',
  ],
};
