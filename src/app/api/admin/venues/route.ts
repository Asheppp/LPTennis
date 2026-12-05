import { NextResponse } from 'next/server';
import { createVenueByAdmin, updateVenueByAdmin } from '@/lib/admin';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';

export async function POST(request: Request) {
  try {
    await requireRole('admin');
    const body: unknown = await request.json();
    const venue = await createVenueByAdmin(body);
    return NextResponse.json({ venue }, { status: 201 });
  } catch (error) {
    return handleMitraApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await requireRole('admin');
    const body: unknown = await request.json();
    const venue = await updateVenueByAdmin(body);
    return NextResponse.json({ venue });
  } catch (error) {
    return handleMitraApiError(error);
  }
}
