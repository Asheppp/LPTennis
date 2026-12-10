import { defineConfig } from 'vitest/config';

/**
 * Tes RLS terhadap proyek Supabase sungguhan (`npm run test:rls`). Dipisah dari `npm test`
 * karena butuh jaringan dan `.env.local` (URL, publishable key, secret key, akun seed).
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['supabase/tests/**/*.test.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
  },
});
