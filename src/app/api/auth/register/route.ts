import { NextResponse } from 'next/server';
import { z } from 'zod';
import { normalizeWaNumber } from '@/lib/booking';
import { hashPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';

const registerSchema = z.object({
  nama: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(80),
  email: z.string().trim().email('Email tidak valid.').toLowerCase(),
  noWa: z
    .string()
    .trim()
    .regex(/^[0-9+\s-]{9,18}$/, 'Nomor WhatsApp tidak valid.'),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter.'),
  peran: z.enum(['pemain', 'mitra']).default('pemain'),
});

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Body request harus berupa JSON yang valid.' },
        { status: 400 },
      );
    }
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data pendaftaran tidak valid.' },
        { status: 400 },
      );
    }

    const existing = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'Email sudah terdaftar. Silakan masuk dengan akun tersebut.' },
        { status: 409 },
      );
    }

    const user = await prisma.user.create({
      data: {
        nama: parsed.data.nama,
        email: parsed.data.email,
        noWa: normalizeWaNumber(parsed.data.noWa),
        passwordHash: hashPassword(parsed.data.password),
        peran: parsed.data.peran,
      },
      select: {
        id: true,
        nama: true,
        email: true,
        peran: true,
      },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/auth/register:', error);
    return NextResponse.json({ error: 'Gagal mendaftarkan akun.' }, { status: 500 });
  }
}
