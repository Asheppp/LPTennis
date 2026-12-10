'use client';

/**
 * Galat di root layout. Menggantikan seluruh dokumen dan tidak memuat CSS global, jadi
 * gayanya ditulis langsung (warna navy dan teks sesuai DESIGN.md, kontras AA).
 */
export default function GalatGlobal({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          background: '#F4F7FB',
          color: '#0B1B33',
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
          padding: 16,
        }}
      >
        <title>Terjadi gangguan — LP Tennis</title>
        <main style={{ maxWidth: 440, textAlign: 'center' }}>
          <p style={{ fontSize: 13, fontWeight: 700, letterSpacing: 2, color: '#B91C1C' }}>
            TERJADI GANGGUAN
          </p>
          <h1 style={{ fontSize: 26, margin: '8px 0' }}>LP Tennis gagal dimuat</h1>
          <p style={{ color: '#475569', lineHeight: 1.6 }}>
            Ada gangguan sementara. Coba muat ulang beberapa saat lagi.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 20 }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{
                minHeight: 44,
                padding: '0 20px',
                borderRadius: 10,
                border: 0,
                background: '#0B1B33',
                color: '#fff',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Coba lagi
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- router mungkin rusak di sini */}
            <a
              href="/"
              style={{
                minHeight: 44,
                display: 'inline-flex',
                alignItems: 'center',
                padding: '0 20px',
                borderRadius: 10,
                border: '1px solid #94A3B8',
                color: '#0B1B33',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              Beranda
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
