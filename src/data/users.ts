import type { UserRecord } from '@/lib/store/types';

/** Kata sandi akun bawaan. */
export const PLAYER_PASSWORD = 'pemain123';
export const MITRA_PASSWORD = 'mitra123';
export const ADMIN_PASSWORD = 'admin123';

export const DEMO_USERS: UserRecord[] = [
  {
    id: 'u-pemain-1',
    nama: 'Raka Pratama',
    username: 'pemain',
    email: 'pemain@lptennis.test',
    noWa: '0812-0000-0001',
    password: PLAYER_PASSWORD,
    peran: 'pemain',
  },
  {
    id: 'u-mitra-1',
    nama: 'Pengelola OnoSant',
    username: 'mitra',
    email: 'mitra.onosant@lptennis.test',
    noWa: '0812-0000-0002',
    password: MITRA_PASSWORD,
    peran: 'mitra',
  },
  {
    id: 'u-mitra-2',
    nama: 'Pengelola Unity Sports',
    username: 'mitra.unity',
    email: 'mitra.unity@lptennis.test',
    noWa: '0812-0000-0003',
    password: MITRA_PASSWORD,
    peran: 'mitra',
  },
  {
    id: 'u-admin-1',
    nama: 'Admin LP Tennis',
    username: 'admin',
    email: 'admin@lptennis.test',
    noWa: null,
    password: ADMIN_PASSWORD,
    peran: 'admin',
  },
];
