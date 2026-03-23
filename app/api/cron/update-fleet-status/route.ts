import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { updateFleetStatuses } from '@/lib/fleet/statusUpdater';
import { handleRouteError } from '@/lib/api/errorHandler';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
      return NextResponse.json({ success: false, error: 'CRON_SECRET not configured' }, { status: 500 });
    }

    const expected = `Bearer ${cronSecret}`;
    const isValid =
      authHeader !== null &&
      authHeader.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));

    if (!isValid) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const result = await updateFleetStatuses();

    if (result.updated > 0) {
      revalidatePath('/');
    }

    return NextResponse.json({
      message: 'Fleet statuses updated',
      ...result,
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Failed to update fleet statuses', 'CRON');
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
