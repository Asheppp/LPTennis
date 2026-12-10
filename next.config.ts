import type { NextConfig } from 'next';

/**
 * Versi dinamis dengan Supabase (PRD v0.4 §1.1): aplikasi berjalan dengan server Next.js
 * (proxy untuk sesi login, route handler, webhook), jadi bukan static export lagi.
 */
const nextConfig: NextConfig = {
  // Dipertahankan dari versi statis supaya semua URL (mis. /venue/slug/) tetap sama.
  trailingSlash: true,
  images: {
    // Foto venue dari Supabase Storage ditampilkan dengan <img> biasa (URL publik bucket,
    // sudah diperkecil saat diunggah), jadi optimasi gambar Next tidak dipakai.
    unoptimized: true,
  },
};

export default nextConfig;
