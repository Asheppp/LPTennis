import type { UserRole } from '@prisma/client';
import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface User {
    id: string;
    nama: string;
    peran: UserRole;
    noWa?: string | null;
  }

  interface Session {
    user: {
      id: string;
      nama: string;
      peran: UserRole;
      noWa?: string | null;
    } & DefaultSession['user'];
  }
}
