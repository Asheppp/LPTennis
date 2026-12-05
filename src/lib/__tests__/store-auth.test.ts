import { beforeEach, describe, expect, it } from 'vitest';
import { getDemoState, resetDemoState } from '@/lib/store';
import {
  AuthError,
  getCurrentUser,
  homePathForRole,
  loginAsDemoRole,
  loginWithPassword,
  logout,
  registerPlayer,
  safeCallbackPath,
} from '@/lib/store/auth';

describe('login demo', () => {
  beforeEach(() => {
    resetDemoState();
  });

  it('masuk dengan email + password demo123 dan menyimpan sesi di localStorage', () => {
    const user = loginWithPassword('MITRA.onosant@lptennis.test ', 'demo123');
    expect(user.peran).toBe('mitra');
    expect(user).not.toHaveProperty('password');
    expect(getCurrentUser(getDemoState())?.id).toBe(user.id);
    expect(window.localStorage.getItem('lptennis:session')).toContain(user.id);
  });

  it('menolak kata sandi yang salah', () => {
    expect(() => loginWithPassword('admin@lptennis.test', 'salah')).toThrow(AuthError);
    expect(getCurrentUser(getDemoState())).toBeNull();
  });

  it('tombol cepat masuk sebagai pemain, mitra, dan admin', () => {
    expect(loginAsDemoRole('pemain').peran).toBe('pemain');
    expect(loginAsDemoRole('mitra').peran).toBe('mitra');
    expect(loginAsDemoRole('admin').peran).toBe('admin');
    expect(homePathForRole('mitra')).toBe('/mitra');
    expect(homePathForRole('admin')).toBe('/admin');
    expect(homePathForRole('pemain')).toBe('/');
  });

  it('keluar menghapus sesi', () => {
    loginAsDemoRole('pemain');
    logout();
    expect(getCurrentUser(getDemoState())).toBeNull();
  });

  it('mendaftarkan akun pemain baru lalu langsung masuk, dan bisa login lagi', () => {
    const user = registerPlayer({
      nama: 'Sinta Wulandari',
      email: 'sinta@contoh.test',
      noWa: '0812-3456-7890',
      password: 'rahasia1',
    });
    expect(user.peran).toBe('pemain');
    expect(getCurrentUser(getDemoState())?.email).toBe('sinta@contoh.test');

    logout();
    expect(loginWithPassword('sinta@contoh.test', 'rahasia1').id).toBe(user.id);
  });

  it('menolak email yang sudah terdaftar dan input tidak valid', () => {
    const base = {
      nama: 'Uji',
      email: 'pemain@lptennis.test',
      noWa: '081234567890',
      password: 'abcdef',
    };
    expect(() => registerPlayer(base)).toThrow('sudah terdaftar');
    expect(() => registerPlayer({ ...base, email: 'baru@contoh.test', noWa: '12345' })).toThrow(
      'WhatsApp',
    );
    expect(() => registerPlayer({ ...base, email: 'baru@contoh.test', password: '123' })).toThrow(
      'minimal 6',
    );
  });

  it('hanya menerima callbackUrl internal', () => {
    expect(safeCallbackPath('/mitra')).toBe('/mitra');
    expect(safeCallbackPath('//evil.example')).toBeNull();
    expect(safeCallbackPath('https://evil.example')).toBeNull();
    expect(safeCallbackPath('/\\evil.example')).toBeNull();
    expect(safeCallbackPath(null)).toBeNull();
  });
});
