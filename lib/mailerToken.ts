import { getAdminToken, upsertAdminToken } from '@/lib/queries/auth';
import mailerSso from './auth/mailerSso';
import { logger } from './utils/logger';

const MAILER_TOKEN_KEY = 'mailer_refresh_token';

// Mutex to prevent concurrent token refreshes (EVE SSO rotates refresh tokens)
let refreshInProgress: Promise<string> | null = null;

export async function getStoredRefreshToken(): Promise<string | null> {
  return await getAdminToken(MAILER_TOKEN_KEY);
}

export async function storeRefreshToken(refreshToken: string): Promise<void> {
  await upsertAdminToken(MAILER_TOKEN_KEY, refreshToken);
  logger.info('Refresh token stored/updated', { module: 'MAILER_TOKEN' });
}

async function refreshMailerToken(): Promise<string> {
  const refreshToken = await getStoredRefreshToken();

  if (!refreshToken) {
    throw new Error(
      'No mailer refresh token stored. Admin must login via /api/auth/mailer-login to authorize the service account.'
    );
  }

  const tokenResponse = await mailerSso.refreshAccessToken(refreshToken);

  // EVE SSO rotates refresh tokens on each use -- must persist the new one
  await storeRefreshToken(tokenResponse.refresh_token);

  logger.debug('Access token refreshed, new refresh token stored', { module: 'MAILER_TOKEN' });

  return tokenResponse.access_token;
}

export async function getMailerAccessToken(): Promise<string> {
  if (refreshInProgress) {
    return refreshInProgress;
  }

  refreshInProgress = refreshMailerToken().finally(() => {
    refreshInProgress = null;
  });

  return refreshInProgress;
}

export async function hasStoredToken(): Promise<boolean> {
  const token = await getStoredRefreshToken();
  return token !== null;
}

export { MAILER_TOKEN_KEY };
