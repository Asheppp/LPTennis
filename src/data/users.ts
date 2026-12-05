import type { UserRecord } from '@/lib/store/types';

/** Password semua akun demo. */
export const DEMO_PASSWORD = 'demo123';

export const DEMO_USERS: UserRecord[] = [
  {
    id: 'u-pemain-1',
    nama: 'Raka Pratama',
    email: 'pemain@lptennis.test',
    noWa: '0812-0000-0001',
    password: DEMO_PASSWORD,
    peran: 'pemain',
  },
  {
    id: 'u-mitra-1',
    nama: 'Pengelola OnoSant',
    email: 'mitra.onosant@lptennis.test',
    noWa: '0812-0000-0002',
    password: DEMO_PASSWORD,
    peran: 'mitra',
  },
  {
    id: 'u-mitra-2',
    nama: 'Pengelola Unity Sports',
    email: 'mitra.unity@lptennis.test',
    noWa: '0812-0000-0003',
    password: DEMO_PASSWORD,
    peran: 'mitra',
  },
  {
    id: 'u-admin-1',
    nama: 'Admin LP Tennis',
    email: 'admin@lptennis.test',
    noWa: null,
    password: DEMO_PASSWORD,
    peran: 'admin',
  },
];
