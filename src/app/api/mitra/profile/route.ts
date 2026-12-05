import { NextResponse } from 'next/server';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';
import { updateVenueProfile } from '@/lib/mitra';

export async function PATCH(request: Request) {
  try {
    const user = await requireRole('mitra');
    const body: unknown = await request.json();
    await updateVenueProfile(user.id, body);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleMitraApiError(error);
  }
}
