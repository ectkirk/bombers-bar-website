import axios from 'axios';
import { sleep } from '../utils/async';
import { logger } from '../utils/logger';
import { env } from '../config/env';
import { ESI_COMPATIBILITY_CACHE_DURATION } from '@/lib/constants/time';
import type {
  ESIResponseHeaders,
  ESIError,
  ESIRequestOptions,
  ESIChangelog,
  MailSpamErrorDetails,
} from '@/types/esi';

export const ESI_BASE_URL = 'https://esi.evetech.net';

const cachedCompatibilityDate: {
  date: string;
  lastFetched: number | null;
  cacheDuration: number;
} = {
  date: '2025-12-16',
  lastFetched: null,
  cacheDuration: ESI_COMPATIBILITY_CACHE_DURATION,
};

export const ESI_CONFIG = {
  REQUEST_TIMEOUT: 30000,
  MAX_RETRIES: 3,
  INITIAL_RETRY_DELAY: 1000,
  MAX_RETRY_DELAY: 10000,
  BACKOFF_MULTIPLIER: 2,
  ERROR_LIMIT_WARNING_THRESHOLD: 20,
  ERROR_LIMIT_CRITICAL_THRESHOLD: 5,
  THROTTLE_DELAY_WARNING: 500,
  THROTTLE_DELAY_CRITICAL: 2000,
  MAX_MAIL_SPAM_DELAY: 15 * 60 * 1000,
};

export const MAILER_CHARACTER_ID = parseInt(process.env.MAILER_CHARACTER_ID || '') || null;
export const WALLET_DIVISION = 1;

export const DOGMA_ATTRIBUTES = {
  LOW_SLOTS: 12,
  MID_SLOTS: 13,
  HIGH_SLOTS: 14,
  CARGO_CAPACITY: 38,
  LAUNCHER_HARDPOINTS: 101,
  TURRET_HARDPOINTS: 102,
  RIG_SLOTS: 1137,
  RIG_SLOTS_ALT: 1154,
  SUBSYSTEM_SLOTS: 1367,
  DRONE_BANDWIDTH: 1271,
  DRONE_BANDWIDTH_USED: 1272,
};

export const DOGMA_EFFECTS = {
  HIGH_SLOT: 12,
  MID_SLOT: 13,
  LOW_SLOT: 11,
  RIG_SLOT: 2663,
  SUB_SYSTEM: 3772,
  DRONE_SLOT: 10,
};

const esiErrorState: {
  errorsRemaining: number | null;
  resetTime: number | null;
  lastUpdated: number | null;
} = {
  errorsRemaining: null,
  resetTime: null,
  lastUpdated: null,
};

const esiRateLimitState: {
  tokensRemaining: number | null;
  tokensLimit: number | null;
  resetTime: number | null;
  lastUpdated: number | null;
  retryAfter: number | null;
} = {
  tokensRemaining: null,
  tokensLimit: null,
  resetTime: null,
  lastUpdated: null,
  retryAfter: null,
};

const requestStats = {
  totalRequests: 0,
  successfulRequests: 0,
  failedRequests: 0,
  retriedRequests: 0,
  throttledRequests: 0,
  rateLimitedRequests: 0,
  tokensConsumed: 0,
};

function updateErrorLimitState(headers: ESIResponseHeaders) {
  const errorLimitRemain = headers['x-esi-error-limit-remain'];
  const errorLimitReset = headers['x-esi-error-limit-reset'];

  if (errorLimitRemain !== undefined) {
    esiErrorState.errorsRemaining = parseInt(errorLimitRemain, 10);
    esiErrorState.lastUpdated = Date.now();
  }

  if (errorLimitReset !== undefined) {
    esiErrorState.resetTime = parseInt(errorLimitReset, 10);
  }
}

function updateRateLimitState(headers: ESIResponseHeaders, status: number) {
  const rateLimitRemain =
    headers['x-ratelimit-remaining'] ||
    headers['x-esi-rate-limit-remain'] ||
    headers['x-esi-ratelimit-remaining'];

  const rateLimitLimit =
    headers['x-ratelimit-limit'] ||
    headers['x-esi-rate-limit-limit'] ||
    headers['x-esi-ratelimit-limit'];

  const rateLimitReset =
    headers['x-ratelimit-reset'] ||
    headers['x-esi-rate-limit-reset'] ||
    headers['x-esi-ratelimit-reset'];

  const retryAfter = headers['retry-after'];

  if (rateLimitRemain !== undefined) {
    esiRateLimitState.tokensRemaining = parseInt(rateLimitRemain, 10);
    esiRateLimitState.lastUpdated = Date.now();
  }

  if (rateLimitLimit !== undefined) {
    esiRateLimitState.tokensLimit = parseInt(rateLimitLimit, 10);
  }

  if (rateLimitReset !== undefined) {
    esiRateLimitState.resetTime = parseInt(rateLimitReset, 10);
  }

  if (retryAfter !== undefined && status === 429) {
    esiRateLimitState.retryAfter = parseInt(retryAfter, 10);
  }

  let tokensUsed = 0;
  if (status >= 200 && status < 300) {
    tokensUsed = 2;
  } else if (status >= 300 && status < 400) {
    tokensUsed = 1;
  } else if (status >= 400 && status < 500) {
    tokensUsed = 5;
  }

  if (tokensUsed > 0) {
    requestStats.tokensConsumed += tokensUsed;
  }
}

function getThrottleDelay() {
  let maxDelay = 0;

  if (esiErrorState.errorsRemaining !== null) {
    const remaining = esiErrorState.errorsRemaining;

    if (remaining <= ESI_CONFIG.ERROR_LIMIT_CRITICAL_THRESHOLD) {
      logger.warn(`CRITICAL: Only ${remaining} errors remaining in error budget`, {
        module: 'ESI',
      });
      maxDelay = Math.max(maxDelay, ESI_CONFIG.THROTTLE_DELAY_CRITICAL);
    } else if (remaining <= ESI_CONFIG.ERROR_LIMIT_WARNING_THRESHOLD) {
      logger.warn(`Only ${remaining} errors remaining in error budget`, { module: 'ESI' });
      maxDelay = Math.max(maxDelay, ESI_CONFIG.THROTTLE_DELAY_WARNING);
    }
  }

  if (esiRateLimitState.tokensRemaining !== null && esiRateLimitState.tokensLimit !== null) {
    const tokensRemaining = esiRateLimitState.tokensRemaining;
    const tokensLimit = esiRateLimitState.tokensLimit;
    const percentRemaining = (tokensRemaining / tokensLimit) * 100;

    if (percentRemaining <= 10) {
      logger.warn(
        `CRITICAL: Only ${tokensRemaining}/${tokensLimit} tokens remaining (${percentRemaining.toFixed(1)}%)`,
        { module: 'ESI' }
      );
      maxDelay = Math.max(maxDelay, ESI_CONFIG.THROTTLE_DELAY_CRITICAL);
    } else if (percentRemaining <= 25) {
      logger.warn(
        `Only ${tokensRemaining}/${tokensLimit} tokens remaining (${percentRemaining.toFixed(1)}%)`,
        { module: 'ESI' }
      );
      maxDelay = Math.max(maxDelay, ESI_CONFIG.THROTTLE_DELAY_WARNING);
    }
  }

  if (esiRateLimitState.retryAfter !== null && esiRateLimitState.retryAfter > 0) {
    const retryAfterMs = esiRateLimitState.retryAfter * 1000;
    logger.warn(`Rate limited - must wait ${esiRateLimitState.retryAfter}s before retry`, {
      module: 'ESI',
    });
    maxDelay = Math.max(maxDelay, retryAfterMs);
    esiRateLimitState.retryAfter = null;
  }

  return maxDelay;
}

function isRetryableError(error: ESIError) {
  const retryableNetworkErrors = [
    'ECONNABORTED',
    'ECONNRESET',
    'ENOTFOUND',
    'ETIMEDOUT',
    'ECONNREFUSED',
    'UND_ERR_SOCKET',
    'UND_ERR_CLOSED',
    'UND_ERR_DESTROYED',
  ];

  if (error.code && retryableNetworkErrors.includes(error.code)) {
    return true;
  }

  if (error.name === 'AbortError' || error.name === 'TypeError') {
    return true;
  }

  if (error.response) {
    const status = error.response.status;

    if (status >= 500 && status < 600) {
      return true;
    }

    if (status === 420) {
      return true;
    }

    if (status === 429) {
      return true;
    }

    if (status === 400 && error.response.data?.error) {
      const errorMsg = error.response.data.error;
      if (typeof errorMsg === 'string' && errorMsg.includes('MailStopSpamming')) {
        return true;
      }
    }
  }

  return false;
}

function calculateRetryDelay(attemptNumber: number, error: ESIError | null = null) {
  const baseDelay = ESI_CONFIG.INITIAL_RETRY_DELAY;

  if (error?.response?.status === 400 && error?.response?.data?.error) {
    const errorMsg = error.response.data.error;
    if (typeof errorMsg === 'string' && errorMsg.includes('MailStopSpamming')) {
      try {
        const detailsMatch = errorMsg.match(/details:\s*({[^}]+})/);
        if (detailsMatch) {
          const details = JSON.parse(detailsMatch[1]);
          if (details.remainingTime) {
            let delayMs = parseInt(details.remainingTime, 10);

            if (delayMs > ESI_CONFIG.MAX_MAIL_SPAM_DELAY) {
              logger.warn(
                `MailStopSpamming delay too long (${(delayMs / 1000).toFixed(1)}s), capping at ${ESI_CONFIG.MAX_MAIL_SPAM_DELAY / 1000}s`,
                { module: 'ESI' }
              );
              delayMs = ESI_CONFIG.MAX_MAIL_SPAM_DELAY;
            }

            logger.info(`MailStopSpamming: waiting ${(delayMs / 1000).toFixed(1)}s before retry`, {
              module: 'ESI',
            });
            return delayMs;
          }
        }
      } catch {
        logger.debug('Failed to parse MailStopSpamming remainingTime', { module: 'ESI' });
      }
    }
  }

  if (error?.response?.headers?.['retry-after']) {
    const retryAfter = parseInt(error.response.headers['retry-after'], 10);
    if (!isNaN(retryAfter)) {
      return retryAfter * 1000;
    }
  }

  const exponentialDelay = baseDelay * Math.pow(ESI_CONFIG.BACKOFF_MULTIPLIER, attemptNumber - 1);

  return Math.min(exponentialDelay, ESI_CONFIG.MAX_RETRY_DELAY);
}

async function fetchRelevantChangelog(
  currentDate: string
): Promise<Record<string, ESIChangelog['changelog'][string]> | null> {
  try {
    const url = 'https://esi.evetech.net/meta/changelog';

    const response = await axios({
      method: 'GET',
      url,
      headers: {
        Accept: 'application/json',
        'X-Compatibility-Date': currentDate,
        'User-Agent': env.ESI_USER_AGENT,
      },
      timeout: 10000,
      validateStatus: (status) => status === 200,
    });

    if (!response || !response.data || !response.data.changelog) {
      return null;
    }

    const filteredChangelog: Record<string, ESIChangelog['changelog'][string]> = {};
    const currentDateObj = new Date(currentDate);

    for (const [changeDate, changes] of Object.entries(response.data.changelog)) {
      const changeDateObj = new Date(changeDate);

      if (changeDateObj > currentDateObj) {
        filteredChangelog[changeDate] = changes as ESIChangelog['changelog'][string];
      }
    }

    return filteredChangelog;
  } catch {
    logger.debug('Failed to fetch changelog', { module: 'ESI' });
    return null;
  }
}

function displayChangelog(
  changelog: Record<string, ESIChangelog['changelog'][string]>,
  currentDate: string,
  latestDate: string
) {
  const changeCount = Object.values(changelog).flat().length;
  logger.warn(
    `New ESI compatibility date available: ${currentDate} -> ${latestDate} (${changeCount} changes). Review before updating cachedCompatibilityDate.date`,
    { module: 'ESI' }
  );
}

export async function refreshCompatibilityDate() {
  try {
    const url = 'https://esi.evetech.net/meta/compatibility-dates';

    const response = await axios({
      method: 'GET',
      url,
      headers: {
        Accept: 'application/json',
        'X-Compatibility-Date': cachedCompatibilityDate.date,
        'User-Agent': env.ESI_USER_AGENT,
      },
      timeout: 10000,
      validateStatus: (status) => status === 200,
    });

    cachedCompatibilityDate.lastFetched = Date.now();

    if (!response || !response.data) {
      return;
    }

    if (response.data.compatibility_dates && response.data.compatibility_dates.length > 0) {
      const latestDate = response.data.compatibility_dates[0];

      if (latestDate > cachedCompatibilityDate.date) {
        const changelog = await fetchRelevantChangelog(cachedCompatibilityDate.date);

        if (changelog && Object.keys(changelog).length > 0) {
          displayChangelog(changelog, cachedCompatibilityDate.date, latestDate);
        } else {
          logger.info(
            `No breaking changes between ${cachedCompatibilityDate.date} and ${latestDate}`,
            { module: 'ESI' }
          );
        }
      }
    }
  } catch {
    logger.debug('Failed to check for compatibility date updates', { module: 'ESI' });
  }
}

export function getCompatibilityDateSync() {
  const now = Date.now();

  if (
    !cachedCompatibilityDate.lastFetched ||
    now - cachedCompatibilityDate.lastFetched > cachedCompatibilityDate.cacheDuration
  ) {
    refreshCompatibilityDate().catch(() => {});
  }

  return cachedCompatibilityDate.date;
}

export function buildEsiHeaders(accessToken: string | null = null, includeContentType: boolean = false) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Compatibility-Date': getCompatibilityDateSync(),
    'User-Agent': env.ESI_USER_AGENT,
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  if (includeContentType) {
    headers['Content-Type'] = 'application/json';
  }

  return headers;
}

refreshCompatibilityDate().catch(() => {});

export async function esiRequest<T = unknown>(
  method: string,
  url: string,
  options: ESIRequestOptions = {}
): Promise<T> {
  const {
    accessToken = null,
    params = {},
    data = null,
    timeout = ESI_CONFIG.REQUEST_TIMEOUT,
    maxRetries = ESI_CONFIG.MAX_RETRIES,
    skipRetry = false,
  } = options as ESIRequestOptions & { data?: unknown };

  const includeContentType = method === 'POST';
  const headers = buildEsiHeaders(accessToken, includeContentType);

  requestStats.totalRequests++;

  let lastError: ESIError | null = null;
  const retryCount = skipRetry ? 1 : maxRetries;

  for (let attempt = 1; attempt <= retryCount; attempt++) {
    try {
      const throttleDelay = getThrottleDelay();
      if (throttleDelay > 0) {
        requestStats.throttledRequests++;
        await sleep(throttleDelay);
      }

      const response = await axios({
        method,
        url,
        headers,
        params,
        data,
        timeout,
        validateStatus: (status) => status < 600,
      });

      updateErrorLimitState(response.headers as ESIResponseHeaders);
      updateRateLimitState(response.headers as ESIResponseHeaders, response.status);

      if (response.status === 429) {
        requestStats.rateLimitedRequests++;
      }

      if (response.status >= 400) {
        const error = new Error(
          `ESI returned ${response.status}: ${response.data?.error || 'Unknown error'}`
        ) as ESIError;
        error.response = {
          status: response.status,
          data: response.data,
          headers: response.headers as ESIResponseHeaders,
        };
        throw error;
      }

      if (response.data === undefined || response.data === null) {
        logger.debug(`Response successful but no data returned from: ${url}`, { module: 'ESI' });
        return (Array.isArray(response.data) ? [] : {}) as T;
      }

      requestStats.successfulRequests++;
      return response.data as T;
    } catch (err) {
      const error = err as ESIError;
      lastError = error;

      if (error.response?.headers) {
        updateErrorLimitState(error.response.headers);
        updateRateLimitState(error.response.headers, error.response.status);
      }

      if (error.response?.status === 429) {
        requestStats.rateLimitedRequests++;
      }

      const shouldRetry = attempt < retryCount && isRetryableError(error);

      if (shouldRetry) {
        requestStats.retriedRequests++;

        const delay = calculateRetryDelay(attempt, error);
        const status = error.response?.status || 'network error';

        logger.debug(
          `Request failed (${status}), retrying in ${delay}ms (attempt ${attempt}/${maxRetries})`,
          { module: 'ESI', url }
        );

        await sleep(delay);
        continue;
      }

      break;
    }
  }

  requestStats.failedRequests++;

  const errorMessage = lastError?.response?.data?.error || lastError?.message || 'Unknown error';
  logger.error(`Request failed after ${retryCount} attempts`, lastError, {
    module: 'ESI',
    url,
    status: lastError?.response?.status,
  });

  throw new Error(`ESI request failed: ${errorMessage}`);
}

export async function esiGet<T = unknown>(
  url: string,
  accessToken: string | null = null,
  params: Record<string, string | number | boolean> = {},
  options: Omit<ESIRequestOptions, 'accessToken' | 'params'> = {}
): Promise<T> {
  return esiRequest('GET', url, {
    accessToken,
    params,
    ...options,
  });
}

export async function esiPost<T = unknown>(
  url: string,
  payload: unknown,
  accessToken: string | null = null,
  options: Omit<ESIRequestOptions, 'accessToken' | 'data'> = {}
): Promise<T> {
  return esiRequest('POST', url, {
    accessToken,
    data: payload,
    ...options,
  });
}

export function getErrorLimitState() {
  return {
    ...esiErrorState,
    resetTimeReadable: esiErrorState.resetTime
      ? new Date(esiErrorState.resetTime * 1000).toISOString()
      : null,
  };
}

export function getRateLimitState() {
  return {
    ...esiRateLimitState,
    resetTimeReadable: esiRateLimitState.resetTime
      ? new Date(esiRateLimitState.resetTime * 1000).toISOString()
      : null,
    percentRemaining:
      esiRateLimitState.tokensRemaining !== null && esiRateLimitState.tokensLimit !== null
        ? ((esiRateLimitState.tokensRemaining / esiRateLimitState.tokensLimit) * 100).toFixed(2) +
          '%'
        : 'N/A',
  };
}

export function getLimitState() {
  return {
    errorLimit: getErrorLimitState(),
    rateLimit: getRateLimitState(),
  };
}

export function getRequestStats() {
  return {
    ...requestStats,
    successRate:
      requestStats.totalRequests > 0
        ? ((requestStats.successfulRequests / requestStats.totalRequests) * 100).toFixed(2) + '%'
        : 'N/A',
    averageTokensPerRequest:
      requestStats.totalRequests > 0
        ? (requestStats.tokensConsumed / requestStats.totalRequests).toFixed(2)
        : 'N/A',
  };
}

export function resetRequestStats() {
  requestStats.totalRequests = 0;
  requestStats.successfulRequests = 0;
  requestStats.failedRequests = 0;
  requestStats.retriedRequests = 0;
  requestStats.throttledRequests = 0;
  requestStats.rateLimitedRequests = 0;
  requestStats.tokensConsumed = 0;
}

export function parseMailStopSpammingError(error: ESIError | null): MailSpamErrorDetails | null {
  if (!error?.response?.data?.error) {
    return null;
  }

  const errorMsg = error.response.data.error;
  if (typeof errorMsg !== 'string' || !errorMsg.includes('MailStopSpamming')) {
    return null;
  }

  try {
    const detailsMatch = errorMsg.match(/details:\s*({[^}]+})/);
    if (detailsMatch) {
      const details = JSON.parse(detailsMatch[1]);
      if (details.remainingTime) {
        const retryAfterMs = parseInt(details.remainingTime, 10);
        const retryAfterDate = new Date(Date.now() + retryAfterMs);

        return {
          isMailSpam: true,
          retryAfterMs,
          retryAfterDate,
          retryAfterSeconds: (retryAfterMs / 1000).toFixed(1),
          retryAfterMinutes: (retryAfterMs / 60000).toFixed(1),
        };
      }
    }
  } catch {
    logger.debug('Failed to parse MailStopSpamming error', { module: 'ESI' });
  }

  return null;
}

export function isMailStopSpammingError(error: ESIError | null): boolean {
  return parseMailStopSpammingError(error) !== null;
}
