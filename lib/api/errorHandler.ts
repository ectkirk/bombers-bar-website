import { NextResponse } from 'next/server';
import { logger } from '@/lib/utils/logger';
import { getErrorMessage } from '@/types/api';

export function handleRouteError(
  error: unknown,
  message: string,
  module = 'ADMIN'
): NextResponse {
  logger.error(message, error, { module });
  return NextResponse.json(
    {
      success: false,
      error: message,
      ...(process.env.NODE_ENV !== 'production' && { details: getErrorMessage(error) }),
    },
    { status: 500 }
  );
}
