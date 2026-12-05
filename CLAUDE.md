# CLAUDE.md — LP Tennis

Website pencarian dan booking lapangan tenis se-Kota Semarang, dalam **mode prototipe tanpa
backend** (docs/PRD.md §1.1). Next.js 16 App Router (static export), React 19, TypeScript
strict, Tailwind v4.

@AGENTS.md — Next.js di repo ini punya perubahan besar dari versi lama. Baca panduan di
`node_modules/next/dist/docs/` sebelum menulis kode Next.

## Dokumen rujukan

- `docs/PRD.md`: spesifikasi produk (v0.3, §1.1 mode prototipe)
- `docs/PROMPT-MODE-DUMMY.md`: brief perombakan ke data dummy
- `docs/DESIGN.md`: token warna, tipografi, komponen, animasi
- `docs/DECISIONS.md`: catatan keputusan teknis

## Aturan project

1. **Tanpa backend.** Jangan menambah database, ORM, API route, server action, auth library,
   atau environment variable wajib. `npm install && npm run dev` harus jalan tanpa `.env`, dan
   `npm run build` harus menghasilkan static export (`out/`).
2. **Semua akses data lewat `src/lib/store/`.** Komponen dan halaman tidak boleh mengimpor
   `src/data/` atau memakai `localStorage` langsung. Data statis ada di `src/data/`; perubahan
   pengguna disimpan lewat `storage.ts` dengan kunci berawalan `lptennis:` (fallback memori).
3. **Error untuk pengguna** turunan `DemoError` (`src/lib/store/errors.ts`). Tampilkan dengan
   `errorMessage(err, fallback)`; aksi tombol pakai `runAction()` dari `components/ui/toast`.
   Toast sukses hanya setelah aksi berhasil. Penyimpanan penuh melempar `StorageFullError`.
4. **Data contoh harus jujur.** Harga, jadwal, foto, dan booking ditandai sebagai data contoh.
   **Jangan pernah menampilkan nomor telepon/WA atau kontak asli venue**: pakai
   `08xx-xxxx-xxxx`. Tidak ada hotlink foto ke situs lain; foto lokal di `public/venues/{slug}/`.
5. **Simulasi, bukan integrasi.** Pembayaran, notifikasi WhatsApp, dan email hanya simulasi di
   layar dengan label jelas ("simulasi", "Mode demo").
6. **Keamanan.** `callbackUrl` hanya menerima path internal. Jangan commit `.env` atau rahasia.
7. **Desain & aksesibilitas** mengikuti DESIGN.md: target sentuh ≥ 44 px, kontras AA, dukung
   `prefers-reduced-motion`, tanpa scroll menyamping di 360 / 768 / 1440 px.
8. **Halaman statis.** Rute dinamis butuh `generateStaticParams`; data yang baru ada di browser
   memakai query string (`/pembayaran?kode=`, `/tiket?kode=`, `/venue/baru?slug=`). Pakai
   `venueHref()` untuk tautan venue. `useSearchParams` harus di dalam `<Suspense>`.
9. **Catat keputusan** (menghapus/menambah dependensi, mengubah perilaku, menafsirkan PRD) di
   `docs/DECISIONS.md` dengan tanggal.
10. Teks antarmuka dan komentar dalam Bahasa Indonesia.

## Perintah

```bash
npm run dev         # http://localhost:3000
npm run typecheck
npm run lint
npm test            # Vitest (src/**/__tests__)
npm run build       # static export ke out/
npm start           # sajikan out/ (scripts/serve-out.mjs)
npm run test:e2e    # Playwright, butuh Chrome; memakai dev server port 3000
node scripts/generate-og.mjs   # buat ulang public/og.png
```

Sebelum selesai: typecheck, lint, test, dan build harus lolos. Akun demo: lihat README (masuk
dengan username; kata sandi = peran + `123`, mis. `admin` / `admin123`). Tombol "Reset data
demo" ada di Dashboard Admin.

## Compact instructions

Saat meringkas percakapan, pertahankan:

- Branch aktif dan commit terakhir, serta pekerjaan yang belum di-commit.
- Permintaan pengguna yang masih berjalan dan instruksi gayanya (mis. "lanjut sampai selesai,
  testing di akhir").
- Keputusan yang sudah dibuat beserta alasannya, terutama yang belum masuk `docs/DECISIONS.md`.
- Hasil terakhir typecheck / lint / test / build / e2e, termasuk error yang belum beres.
- Jebakan lingkungan: Windows + PowerShell 5.1 (tulis file UTF-8 tanpa BOM), Playwright memakai
  `channel: 'msedge'` untuk skrip ad hoc, dev server di port 3000.

Boleh dibuang: isi file yang bisa dibaca ulang, log build/test lengkap, dan langkah eksplorasi
yang sudah tidak relevan.
