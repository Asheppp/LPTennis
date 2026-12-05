import { NextResponse } from 'next/server';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';
import { saveCourtAndPricing } from '@/lib/mitra';

export async function POST(request: Request) {
  try {
    const user = await requireRole('mitra');
    const body: unknown = await request.json();
    const result = await saveCourtAndPricing(user.id, body);
    return NextResponse.json(result);
  } catch (error) {
    return handleMitraApiError(error);
  }
}
