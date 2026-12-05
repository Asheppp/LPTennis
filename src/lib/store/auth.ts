/**
 * Login demo (PRD §1.1): akun dari `src/data/users.ts` + akun yang didaftarkan di browser.
 * Sesi disimpan di localStorage (`lptennis:session`). Tidak ada keamanan sungguhan.
 */
import { getAllUsers } from './db';
import { DemoError } from './errors';
import { getDemoState, updateDemoState } from './state';
import type { DemoState, UserRecord, UserRole } from './types';

export type PublicUser = Omit<UserRecord, 'password'>;

export class AuthError extends DemoError {}

function toPublic(user: UserRecord): PublicUser {
  const copy: Partial<UserRecord> = { ...user };
  delete copy.password;
  return copy as PublicUser;
}

export function getCurrentUser(state: DemoState): PublicUser | null {
  if (!state.session) return null;
  const user = getAllUsers(state).find((u) => u.id === state.session!.userId);
  return user ? toPublic(user) : null;
}

/** Halaman beranda tiap peran setelah masuk. */
export function homePathForRole(role: UserRole): string {
  if (role === 'mitra') return '/mitra';
  if (role === 'admin') return '/admin';
  return '/';
}

/**
 * Hanya menerima jalur internal (`/...`) sebagai tujuan setelah login,
 * supaya `?callbackUrl=` tidak bisa dipakai untuk mengalihkan ke situs lain.
 */
export function safeCallbackPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return null;
  }
  return value;
}

function startSession(userId: string) {
  updateDemoState('session', () => ({ userId, createdAt: new Date().toISOString() }));
}

export function loginWithPassword(email: string, password: string): PublicUser {
  const normalized = email.trim().toLowerCase();
  const user = getAllUsers(getDemoState()).find((u) => u.email.toLowerCase() === normalized);
  if (!user || user.password !== password) {
    throw new AuthError('Email atau kata sandi tidak cocok.');
  }
  startSession(user.id);
  return toPublic(user);
}

/** Tombol cepat "Masuk sebagai Pemain / Mitra / Admin": akun demo pertama dengan peran itu. */
export function loginAsDemoRole(role: UserRole): PublicUser {
  const user = getAllUsers(getDemoState()).find((u) => u.peran === role);
  if (!user) throw new AuthError('Akun demo tidak ditemukan.');
  startSession(user.id);
  return toPublic(user);
}

export function logout(): void {
  updateDemoState('session', () => null);
}

export interface RegisterPlayerInput {
  nama: string;
  email: string;
  noWa: string;
  password: string;
}

/** Daftar akun pemain baru, disimpan di localStorage, lalu langsung masuk. */
export function registerPlayer(input: RegisterPlayerInput): PublicUser {
  const nama = input.nama.trim();
  const email = input.email.trim().toLowerCase();
  const noWa = input.noWa.trim();

  if (nama.length < 2) throw new AuthError('Nama minimal 2 karakter.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthError('Format email tidak valid.');
  if (!/^(\+62|62|0)8\d{7,12}$/.test(noWa.replace(/[\s-]/g, ''))) {
    throw new AuthError('Nomor WhatsApp tidak valid. Contoh: 081234567890.');
  }
  if (input.password.length < 6) throw new AuthError('Kata sandi minimal 6 karakter.');

  const state = getDemoState();
  if (getAllUsers(state).some((u) => u.email.toLowerCase() === email)) {
    throw new AuthError('Email ini sudah terdaftar. Silakan masuk.');
  }

  const user: UserRecord = {
    id: `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    nama,
    email,
    noWa,
    password: input.password,
    peran: 'pemain',
  };
  updateDemoState('users', (prev) => [...prev, user]);
  startSession(user.id);
  return toPublic(user);
}
