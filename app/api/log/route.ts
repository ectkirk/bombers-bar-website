import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/utils/logger';
import type { ClientLogPayload } from '@/types/logger';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const payload: ClientLogPayload = await request.json();

    const { level, message, error, context } = payload;

    if (!level || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const serverContext = {
      ...context,
      source: 'client' as const,
      module: context?.module || 'CLIENT',
    };

    const errorObj = error
      ? Object.assign(new Error(error.message), { name: error.name, stack: error.stack })
      : undefined;

    switch (level) {
      case 'debug':
        logger.debug(message, serverContext);
        break;
      case 'info':
        logger.info(message, serverContext);
        break;
      case 'warn':
        logger.warn(message, serverContext);
        break;
      case 'error':
        logger.error(message, errorObj, serverContext);
        break;
      default:
        return NextResponse.json({ error: 'Invalid log level' }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to process log' }, { status: 500 });
  }
}
