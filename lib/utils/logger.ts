import type { LogContext, LogLevelValue, ErrorDetails } from '@/types/logger';
import type { DiscordEmbed, DiscordEmbedField } from '@/types/discord';
import { LogLevel } from '@/types/logger';

const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL || '';

const MIN_LOG_LEVEL: LogLevelValue =
  process.env.NODE_ENV === 'development' ? LogLevel.DEBUG : LogLevel.INFO;

let isLoggingToDiscord = false;

function formatTimestamp(): string {
  return new Date().toISOString();
}

function formatPrefix(level: string, module?: string): string {
  const timestamp = formatTimestamp();
  return module ? `[${timestamp}] [${level}] [${module}]` : `[${timestamp}] [${level}]`;
}

function extractErrorDetails(error: unknown): ErrorDetails {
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

async function sendDiscordWebhook(
  webhookUrl: string,
  payload: { embeds: DiscordEmbed[] },
  maxRetries = 2
): Promise<boolean> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) return true;

      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : 1000;
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }

      if (attempt === maxRetries) return false;
    } catch {
      if (attempt === maxRetries) return false;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  return false;
}

async function sendToDiscord(
  level: 'warn' | 'error',
  message: string,
  error?: unknown,
  context?: LogContext
): Promise<void> {
  if (!DISCORD_WEBHOOK_URL) return;
  if (isLoggingToDiscord) return;

  isLoggingToDiscord = true;

  try {
    const moduleName = context?.module || 'UNKNOWN';
    const errorDetails = error ? extractErrorDetails(error) : null;
    const isClient = context?.source === 'client';

    const fields: DiscordEmbedField[] = [
      {
        name: 'Module',
        value: moduleName,
        inline: true,
      },
    ];

    if (errorDetails) {
      fields.push({
        name: 'Error Type',
        value: errorDetails.name,
        inline: true,
      });

      if (errorDetails.stack) {
        const stackPreview = errorDetails.stack.substring(0, 1000);
        fields.push({
          name: 'Stack Trace',
          value: `\`\`\`\n${stackPreview}${errorDetails.stack.length > 1000 ? '\n...' : ''}\n\`\`\``,
          inline: false,
        });
      }
    }

    const contextData = { ...context };
    delete contextData.module;
    delete contextData.source;

    if (Object.keys(contextData).length > 0) {
      fields.push({
        name: 'Context',
        value: `\`\`\`json\n${JSON.stringify(contextData, null, 2).substring(0, 500)}\n\`\`\``,
        inline: false,
      });
    }

    const embed: DiscordEmbed = {
      title: `${level === 'error' ? 'Error' : 'Warning'}: ${moduleName}`,
      description: message,
      color: level === 'error' ? 0xff0000 : 0xffff00,
      fields,
      timestamp: new Date().toISOString(),
      footer: {
        text: `Bombers Bar SRP | ${isClient ? 'Client' : 'Server'}`,
      },
    };

    await sendDiscordWebhook(DISCORD_WEBHOOK_URL, { embeds: [embed] });
  } finally {
    isLoggingToDiscord = false;
  }
}

export const logger = {
  debug(message: string, context?: LogContext): void {
    if (MIN_LOG_LEVEL > LogLevel.DEBUG) return;
    const prefix = formatPrefix('DEBUG', context?.module);
    console.log(`${prefix} ${message}`);
  },

  info(message: string, context?: LogContext): void {
    if (MIN_LOG_LEVEL > LogLevel.INFO) return;
    const prefix = formatPrefix('INFO', context?.module);
    console.log(`${prefix} ${message}`);
  },

  warn(message: string, context?: LogContext): void {
    if (MIN_LOG_LEVEL > LogLevel.WARN) return;
    const prefix = formatPrefix('WARN', context?.module);
    console.warn(`${prefix} ${message}`);
    sendToDiscord('warn', message, undefined, context).catch(() => {});
  },

  error(message: string, error?: unknown, context?: LogContext): void {
    const prefix = formatPrefix('ERROR', context?.module);
    if (error) {
      console.error(`${prefix} ${message}`, error);
    } else {
      console.error(`${prefix} ${message}`);
    }
    sendToDiscord('error', message, error, context).catch(() => {});
  },
};
