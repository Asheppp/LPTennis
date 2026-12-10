import { defineConfig, devices } from '@playwright/test';
import { loadEnvConfig } from '@next/env';

// Login memakai Supabase Auth, jadi kredensial SEED_* dan URL proyek harus tersedia.
loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });

export default defineConfig({
  testDir: './e2e',
  // Tes booking WhatsApp dan daftar venue memakai Supabase sungguhan: dijalankan lewat `npm run test:e2e:booking`.
  testIgnore: ['**/booking-wa.spec.ts', '**/daftar-venue.spec.ts'],
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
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
