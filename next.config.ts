import type { NextConfig } from 'next';

/**
 * Versi dinamis dengan Supabase (PRD v0.4 §1.1): aplikasi berjalan dengan server Next.js
 * (proxy untuk sesi login, route handler, webhook), jadi bukan static export lagi.
 */
const nextConfig: NextConfig = {
  // Dipertahankan dari versi statis supaya semua URL (mis. /venue/slug/) tetap sama.
  trailingSlash: true,
  images: {
    // Foto masih di public/venues/. Optimasi gambar dinyalakan setelah foto pindah ke
    // Supabase Storage (Tahap 2).
    unoptimized: true,
  },
};

export default nextConfig;
