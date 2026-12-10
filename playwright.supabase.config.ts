import { loadEnvConfig } from '@next/env';
import { defineConfig, devices } from '@playwright/test';

// Muat `.env.local` supaya konfigurasi Supabase tersedia di proses tes dan dev server.
loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });

export default defineConfig({
  testDir: './e2e',
  testMatch: [
    '**/booking-wa.spec.ts',
    '**/daftar-venue.spec.ts',
    '**/analitik.spec.ts',
    '**/admin.spec.ts',
    '**/audit-panel.spec.ts',
  ],
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    // Banner pencatatan kunjungan sudah dijawab "Tolak" supaya tidak menutupi tombol yang diuji.
    // Tes analitik membuat konteks sendiri tanpa pilihan ini.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: 'http://localhost:3000',
          localStorage: [{ name: 'lp_analitik_pilihan', value: 'tolak' }],
        },
      ],
    },
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chrome',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },
  ],
  webServer: {
    command: 'npm run dev -- --hostname localhost --port 3000',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
