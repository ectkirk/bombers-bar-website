export const LogLevel = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
} as const;

export type LogLevelValue = (typeof LogLevel)[keyof typeof LogLevel];

export interface LogContext {
  module?: string;
  source?: 'client' | 'server';
  [key: string]: unknown;
}

export interface ClientLogContext extends LogContext {
  component?: string;
  action?: string;
  url?: string;
}

export interface ErrorDetails {
  name: string;
  message: string;
  stack?: string;
}

export interface ClientLogPayload {
  level: 'debug' | 'info' | 'warn' | 'error';
  message: string;
  error?: ErrorDetails;
  context?: ClientLogContext;
  timestamp: string;
}
