import type { SupabaseClient } from '@supabase/supabase-js';

/** Lihat `totp.mjs`. */
export function base32KeByte(teks: string): Buffer;
export function kodeTotp(rahasia: string, waktuMs?: number, langkah?: number, digit?: number): string;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function verifikasiTotp(klien: SupabaseClient<any, any, any>, rahasia: string): Promise<void>;
