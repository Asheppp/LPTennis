# CLAUDE.md — LP Tennis

Website pencarian dan booking lapangan tenis se-Kota Semarang. Branch `supabase` mengubah
prototipe data dummy (branch `prototype-dummy`, diarsipkan) menjadi **website dinamis dengan
Supabase** (docs/PRD.md v0.4 §1.1), bertahap sesuai docs/PROMPT-SUPABASE.md. Next.js 16 App
Router (dengan server, bukan static export), React 19, TypeScript strict, Tailwind v4.

@AGENTS.md — Next.js di repo ini punya perubahan besar dari versi lama. Baca panduan di
`node_modules/next/dist/docs/` sebelum menulis kode Next.

## Dokumen rujukan

- `docs/PRD.md`: spesifikasi produk (v0.4, §1.1 versi Supabase, §1.2 checkout tamu)
- `docs/PRD-ADMIN.md` dan `docs/DESIGN-ADMIN.md`: website admin dan rekap
- `docs/PROMPT-SUPABASE.md`: tahapan perpindahan ke Supabase (berhenti di akhir tiap tahap)
- `docs/PROMPT-MODE-DUMMY.md`: brief prototipe data dummy (arsip)
- `docs/DESIGN.md`: token warna, tipografi, komponen, animasi
- `docs/DECISIONS.md`: catatan keputusan teknis

## Aturan project

1. **Backend = Supabase.** Postgres, Auth, Storage, Realtime lewat klien di `src/lib/supabase/`
   (`server.ts`, `client.ts`, `admin.ts`). Jangan menambah ORM atau auth library lain. RLS aktif
   di semua tabel sejak migrasi pertama. Skema hanya lewat `supabase/migrations/`. Proyek tidak
   memberi izin otomatis ke tabel baru: setiap migrasi yang menambah tabel wajib menulis `grant`
   untuk anon/authenticated/service_role. Nama berkas migrasi = versi yang tercatat di database.
   `npm install && npm run dev` tetap jalan tanpa `.env.local` (mode prototipe) selama tahap
   perpindahan belum selesai.
2. **Semua akses data lewat `src/lib/store/`.** Data venue publik dari katalog: server memanggil
   `muatKatalogVenue()` (`katalog-server.ts`), browser menerimanya lewat `KatalogProvider` di
   root layout (ISR 60 detik). Komponen dan halaman tidak boleh mengimpor
   `src/data/`, `src/lib/supabase/`, atau memakai `localStorage` langsung. Isi store diganti ke
   Supabase per tahap dengan bentuk fungsi yang sama sebisa mungkin. Selama masih dummy: data
   statis di `src/data/`, perubahan pengguna lewat `storage.ts` dengan kunci `lptennis:`.
3. **Error untuk pengguna** turunan `DemoError` (`src/lib/store/errors.ts`). Tampilkan dengan
   `errorMessage(err, fallback)`; aksi tombol pakai `runAction()` dari `components/ui/toast`.
   Toast sukses hanya setelah aksi berhasil. Penyimpanan penuh melempar `StorageFullError`.
4. **Data contoh harus jujur.** Harga, jadwal, foto, dan booking ditandai sebagai data contoh.
   **Jangan pernah menampilkan nomor telepon/WA atau kontak asli venue**: pakai
   `08xx-xxxx-xxxx`. Tidak ada hotlink foto ke situs lain: foto venue disimpan di Supabase Storage
   bucket `venue-photos` (`{slug}/{n}.jpg`, unggah dengan `npm run db:foto`); `public/venues/`
   hanya sumber unggahan dan cadangan mode prototipe.
5. **Simulasi, bukan integrasi.** Pembayaran, notifikasi WhatsApp, dan email hanya simulasi di
   layar dengan label jelas ("simulasi", "Mode demo").
6. **Keamanan.** `callbackUrl` hanya menerima path internal. Jangan commit `.env`,
   `.env.local`, atau rahasia. `SUPABASE_SECRET_KEY` hanya di server (`admin.ts` bertanda
   `server-only`), tidak pernah berawalan `NEXT_PUBLIC_` atau diimpor di file `"use client"`.
   Angka uang dihitung di database/server. Timestamp disimpan UTC, aturan jam memakai WIB.
7. **Desain & aksesibilitas** mengikuti DESIGN.md: target sentuh ≥ 44 px, kontras AA, dukung
   `prefers-reduced-motion`, tanpa scroll menyamping di 360 / 768 / 1440 px. Panel admin baru
   mengikuti DESIGN-ADMIN.md (pengecualian: target klik 36 px untuk mouse, tetap 44 px sentuh).
8. **Routing.** Sesi login disegarkan dan `/mitra`, `/admin` dilindungi di `src/proxy.ts`
   (Next 16: `proxy`, bukan `middleware`). Pakai `venueHref()` untuk tautan venue.
   `useSearchParams` harus di dalam `<Suspense>`.
9. **Catat keputusan** (menghapus/menambah dependensi, mengubah perilaku, menafsirkan PRD) di
   `docs/DECISIONS.md` dengan tanggal.
10. Teks antarmuka dan komentar dalam Bahasa Indonesia.

## Perintah

```bash
npm run dev         # http://localhost:3000
npm run typecheck
npm run lint
npm test            # Vitest (src/**/__tests__)
npm run build
npm start           # next start
npm run test:e2e    # Playwright, butuh Chrome; dev server port 3000 dengan env Supabase kosong
npm run db:link     # hubungkan Supabase CLI ke proyek (sekali)
npm run db:migrate  # terapkan supabase/migrations/ ke proyek terhubung
npm run db:seed     # jalankan supabase/seed.sql (CLI)
npm run db:seed:data   # isi data venue lewat API (secret key), sama dengan seed.sql
npm run db:seed:akun   # akun admin + 2 mitra dari SEED_* di .env.local
npm run db:foto     # unggah foto public/venues ke Storage dan perbarui venue_photos
npm run test:rls    # tes RLS terhadap proyek Supabase sungguhan
npm run db:types    # buat ulang src/lib/supabase/database.types.ts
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
- Tahap PROMPT-SUPABASE yang sedang dikerjakan dan apakah sudah dikonfirmasi pengguna.
- Jebakan lingkungan: Windows + PowerShell 5.1 (tulis file UTF-8 tanpa BOM), Playwright memakai
  `channel: 'msedge'` untuk skrip ad hoc, dev server di port 3000, Supabase CLI 3.x
  (`config.jsonc`, perintah hosted butuh `--remote` dan konfirmasi).

Boleh dibuang: isi file yang bisa dibaca ulang, log build/test lengkap, dan langkah eksplorasi
yang sudah tidak relevan.
