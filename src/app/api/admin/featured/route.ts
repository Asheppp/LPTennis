import { NextResponse } from 'next/server';
import { updateFeaturedHeroVenues } from '@/lib/admin';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';

export async function PUT(request: Request) {
  try {
    await requireRole('admin');
    const body: unknown = await request.json();
    await updateFeaturedHeroVenues(body);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleMitraApiError(error);
  }
}
