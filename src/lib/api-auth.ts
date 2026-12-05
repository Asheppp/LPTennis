import type { UserRole } from '@prisma/client';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { auth } from './auth';
import { MitraError } from './mitra';

export async function requireRole(allowedRole: UserRole) {
  const session = await auth();
  if (!session?.user?.id) {
    throw new MitraError(401, 'Silakan masuk terlebih dahulu.');
  }
  if (session.user.peran !== allowedRole) {
    throw new MitraError(403, `Akses khusus peran ${allowedRole}.`);
  }
  return session.user;
}

export function handleMitraApiError(error: unknown) {
  if (error instanceof MitraError) {
    return NextResponse.json({ error: error.message }, { status: error.statusCode });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message ?? 'Input tidak valid.' },
      { status: 400 },
    );
  }
  console.error('Mitra API error:', error);
  return NextResponse.json({ error: 'Terjadi kesalahan pada server.' }, { status: 500 });
}
