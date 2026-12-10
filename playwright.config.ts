import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // Tes booking WhatsApp memakai Supabase sungguhan: dijalankan lewat `npm run test:e2e:booking`.
  testIgnore: ['**/booking-wa.spec.ts'],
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
    // Tes e2e saat ini menguji alur data dummy. Env Supabase dikosongkan supaya proxy tidak
    // mengunci /mitra dan /admin walau .env.local sudah terisi (Next tidak menimpa variabel
    // yang sudah ada di proses). Dihapus setelah login Supabase dipakai (Tahap 4).
    env: {
      ...(process.env as Record<string, string>),
      NEXT_PUBLIC_SUPABASE_URL: '',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '',
    },
  },
});
