import type { UserRole } from '@prisma/client';
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { z } from 'zod';
import { verifyPassword } from './password';
import { prisma } from './prisma';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: {
    strategy: 'jwt',
  },
  pages: {
    signIn: '/masuk',
  },
  providers: [
    Credentials({
      name: 'Email & Kata Sandi',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Kata sandi', type: 'password' },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase().trim() },
        });

        if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
          return null;
        }

        return {
          id: user.id,
          name: user.nama,
          nama: user.nama,
          email: user.email,
          peran: user.peran,
          noWa: user.noWa,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.nama = user.nama;
        token.peran = user.peran;
        token.noWa = user.noWa ?? null;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.nama = (token.nama as string | undefined) ?? session.user.name ?? 'Pengguna';
        session.user.peran = (token.peran as UserRole | undefined) ?? 'pemain';
        session.user.noWa = (token.noWa as string | null | undefined) ?? null;
      }
      return session;
    },
  },
});
