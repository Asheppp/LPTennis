import { NextResponse } from 'next/server';
import { updatePayoutStatusByAdmin } from '@/lib/admin';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';

export async function PATCH(request: Request) {
  try {
    await requireRole('admin');
    const body: unknown = await request.json();
    const payout = await updatePayoutStatusByAdmin(body);
    return NextResponse.json({ payout });
  } catch (error) {
    return handleMitraApiError(error);
  }
}
