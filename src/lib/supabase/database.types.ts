/**
 * Tipe skema database. Berkas ini akan ditimpa oleh `npm run db:types` setelah migrasi
 * Tahap 1 diterapkan. Sampai saat itu skema `public` masih kosong.
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: Record<string, never>;
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
