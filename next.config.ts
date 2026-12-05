import type { NextConfig } from 'next';

/**
 * Mode prototipe: situs statis tanpa server (PRD §1.1). `npm run build` menghasilkan folder
 * `out/` yang bisa diunggah ke hosting statis mana pun.
 */
const nextConfig: NextConfig = {
  output: 'export',
  // Tiap halaman jadi `halaman/index.html`, cocok untuk semua hosting statis.
  trailingSlash: true,
  images: {
    // Optimasi gambar butuh server; di situs statis gambar disajikan apa adanya.
    unoptimized: true,
  },
};

export default nextConfig;
