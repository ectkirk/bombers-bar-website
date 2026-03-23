'use client';

import type { ClientLogContext, ErrorDetails } from '@/types/logger';

let recentErrorCount = 0;
let lastErrorReset = Date.now();
const MAX_ERRORS_PER_MINUTE = 5;
const ERROR_WINDOW_MS = 60 * 1000;

function shouldSendError(): boolean {
  const now = Date.now();

  if (now - lastErrorReset > ERROR_WINDOW_MS) {
    recentErrorCount = 0;
    lastErrorReset = now;
  }

  if (recentErrorCount >= MAX_ERRORS_PER_MINUTE) {
    return false;
  }

  recentErrorCount++;
  return true;
}

function extractErrorDetails(error: unknown): ErrorDetails | undefined {
  if (!error) return undefined;

  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
  }

  return {
    name: 'UnknownError',
    message: String(error),
  };
}

async function sendLog(
  level: 'debug' | 'info' | 'warn' | 'error',
  message: string,
  error?: unknown,
  context?: ClientLogContext
): Promise<void> {
  if ((level === 'debug' || level === 'info') && process.env.NODE_ENV === 'production') {
    return;
  }

  if ((level === 'error' || level === 'warn') && !shouldSendError()) {
    return;
  }

  try {
    const response = await fetch('/api/log', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        level,
        message,
        error: extractErrorDetails(error),
        context: {
          ...context,
          url: typeof window !== 'undefined' ? window.location.href : undefined,
        },
        timestamp: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      console.error('[clientLogger] Failed to send log to server');
    }
  } catch {
  }
}

export const clientLogger = {
  debug(message: string, context?: ClientLogContext): void {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[DEBUG] ${message}`, context || '');
    }
    sendLog('debug', message, undefined, context);
  },

  info(message: string, context?: ClientLogContext): void {
    console.log(`[INFO] ${message}`, context || '');
    sendLog('info', message, undefined, context);
  },

  warn(message: string, context?: ClientLogContext): void {
    console.warn(`[WARN] ${message}`, context || '');
    sendLog('warn', message, undefined, context);
  },

  error(message: string, error?: unknown, context?: ClientLogContext): void {
    if (error) {
      console.error(`[ERROR] ${message}`, error, context || '');
    } else {
      console.error(`[ERROR] ${message}`, context || '');
    }
    sendLog('error', message, error, context);
  },
};
