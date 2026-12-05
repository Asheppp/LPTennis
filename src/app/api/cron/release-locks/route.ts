import { NextResponse } from 'next/server';
import { releaseExpiredSlotLocks } from '@/lib/booking';

export const dynamic = 'force-dynamic';

async function handleRelease() {
  const releasedCount = await releaseExpiredSlotLocks();
  return NextResponse.json({
    releasedCount,
    checkedAt: new Date().toISOString(),
  });
}

export async function GET() {
  return handleRelease();
}

export async function POST() {
  return handleRelease();
}
