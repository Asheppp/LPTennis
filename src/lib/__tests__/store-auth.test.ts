import { beforeEach, describe, expect, it } from 'vitest';
import { getDemoState, resetDemoState } from '@/lib/store';
import {
  AuthError,
  getCurrentUser,
  homePathForRole,
  loginWithPassword,
  logout,
  registerPlayer,
  safeCallbackPath,
  uniqueUsername,
} from '@/lib/store/auth';
import { updateDemoState } from '@/lib/store/state';

describe('login demo', () => {
  beforeEach(() => {
    resetDemoState();
  });

  it('masuk dengan username + kata sandi per peran dan menyimpan sesi di localStorage', () => {
    const user = loginWithPassword(' MITRA ', 'mitra123');
    expect(user.peran).toBe('mitra');
    expect(user).not.toHaveProperty('password');
    expect(getCurrentUser(getDemoState())?.id).toBe(user.id);
    expect(window.localStorage.getItem('lptennis:session')).toContain(user.id);
  });

  it('menolak kata sandi yang salah', () => {
    expect(() => loginWithPassword('admin', 'salah')).toThrow(AuthError);
    // Kata sandi peran lain tidak berlaku
    expect(() => loginWithPassword('admin', 'pemain123')).toThrow(AuthError);
    // Email bukan username
    expect(() => loginWithPassword('admin@lptennis.test', 'admin123')).toThrow(AuthError);
    expect(getCurrentUser(getDemoState())).toBeNull();
  });

  it('akun bawaan: username sesuai peran, kata sandi = username + 123', () => {
    expect(loginWithPassword('pemain', 'pemain123').peran).toBe('pemain');
    expect(loginWithPassword('mitra', 'mitra123').peran).toBe('mitra');
    expect(loginWithPassword('admin', 'admin123').peran).toBe('admin');
    expect(homePathForRole('mitra')).toBe('/mitra');
    expect(homePathForRole('admin')).toBe('/admin');
    expect(homePathForRole('pemain')).toBe('/');
  });

  it('keluar menghapus sesi', () => {
    loginWithPassword('pemain', 'pemain123');
    logout();
    expect(getCurrentUser(getDemoState())).toBeNull();
  });

  it('mendaftarkan akun pemain baru lalu langsung masuk, dan bisa login lagi', () => {
    const user = registerPlayer({
      nama: 'Sinta Wulandari',
      username: 'Sinta.W',
      email: 'sinta@contoh.test',
      noWa: '0812-3456-7890',
      password: 'rahasia1',
    });
    expect(user.peran).toBe('pemain');
    expect(getCurrentUser(getDemoState())?.email).toBe('sinta@contoh.test');

    logout();
    expect(user.username).toBe('sinta.w');
    expect(loginWithPassword('sinta.w', 'rahasia1').id).toBe(user.id);
  });

  it('menolak email yang sudah terdaftar dan input tidak valid', () => {
    const base = {
      nama: 'Uji',
      username: 'uji_baru',
      email: 'pemain@lptennis.test',
      noWa: '081234567890',
      password: 'abcdef',
    };
    expect(() => registerPlayer(base)).toThrow('sudah terdaftar');
    expect(() => registerPlayer({ ...base, username: 'admin', email: 'baru@contoh.test' })).toThrow(
      'sudah dipakai',
    );
    expect(() =>
      registerPlayer({ ...base, username: 'ada spasi', email: 'baru@contoh.test' }),
    ).toThrow('Username');
    expect(() => registerPlayer({ ...base, email: 'baru@contoh.test', noWa: '12345' })).toThrow(
      'WhatsApp',
    );
    expect(() => registerPlayer({ ...base, email: 'baru@contoh.test', password: '123' })).toThrow(
      'minimal 6',
    );
  });

  it('username unik diberi akhiran angka bila sudah dipakai', () => {
    expect(uniqueUsername('Mitra', getDemoState())).toBe('mitra2');
    expect(uniqueUsername('sari.dewi', getDemoState())).toBe('sari.dewi');
    expect(uniqueUsername('a b', getDemoState())).toBe('abmitra');
  });

  it('akun tersimpan tanpa username tetap bisa masuk dengan bagian depan email', () => {
    updateDemoState('users', (prev) => [
      ...prev,
      {
        id: 'u-lama',
        nama: 'Akun Lama',
        email: 'Lama.Sekali@contoh.test',
        noWa: null,
        password: 'rahasia1',
        peran: 'pemain',
      } as never,
    ]);
    expect(loginWithPassword('lama.sekali', 'rahasia1').id).toBe('u-lama');
  });

  it('hanya menerima callbackUrl internal', () => {
    expect(safeCallbackPath('/mitra')).toBe('/mitra');
    expect(safeCallbackPath('//evil.example')).toBeNull();
    expect(safeCallbackPath('https://evil.example')).toBeNull();
    expect(safeCallbackPath('/\\evil.example')).toBeNull();
    expect(safeCallbackPath(null)).toBeNull();
  });
});
