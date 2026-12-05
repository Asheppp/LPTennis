import { NextResponse } from 'next/server';
import { handleMitraApiError, requireRole } from '@/lib/api-auth';
import { createSlotBlock, MitraError, removeSlotBlock } from '@/lib/mitra';

export async function POST(request: Request) {
  try {
    const user = await requireRole('mitra');
    const body: unknown = await request.json();
    const block = await createSlotBlock(user.id, body);
    return NextResponse.json({ block }, { status: 201 });
  } catch (error) {
    return handleMitraApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireRole('mitra');
    const { searchParams } = new URL(request.url);
    const blockId = searchParams.get('id');
    if (!blockId) {
      throw new MitraError(400, 'Parameter id blokir wajib diisi.');
    }
    await removeSlotBlock(user.id, blockId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return handleMitraApiError(error);
  }
}
