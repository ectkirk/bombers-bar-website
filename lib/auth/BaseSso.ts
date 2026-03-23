import axios from 'axios';
import crypto from 'crypto';
import { buildScopeString } from './scopes';
import * as jwks from './jwks';
import type { SSOConfig, TokenResponse, CharacterInfo, EVEJWTPayload } from '@/types/auth';
import { isAxiosError } from '@/types/auth';
import { logger } from '../utils/logger';

const SSO_BASE_URL = 'https://login.eveonline.com';

export class BaseSso {
  protected clientId: string;
  protected secretKey: string;
  protected callbackUrl: string;
  protected label: string;

  constructor({ clientId, secretKey, callbackUrl, label = 'SSO' }: SSOConfig) {
    this.clientId = clientId;
    this.secretKey = secretKey;
    this.callbackUrl = callbackUrl;
    this.label = label;

    if (!this.clientId || !this.secretKey || !this.callbackUrl) {
      throw new Error(`${this.label} credentials not configured`);
    }
  }

  getAuthorizationUrl(
    state: string,
    requestedScopes: readonly string[] | string[] | string | null = null
  ): string {
    let scopes = 'publicData';

    if (requestedScopes) {
      if (Array.isArray(requestedScopes)) {
        scopes = buildScopeString(requestedScopes);
      } else if (typeof requestedScopes === 'string') {
        scopes = requestedScopes;
      }
    }

    const params = new URLSearchParams({
      response_type: 'code',
      redirect_uri: this.callbackUrl,
      client_id: this.clientId,
      scope: scopes,
      state: state,
    });

    return `${SSO_BASE_URL}/v2/oauth/authorize/?${params.toString()}`;
  }

  generateState(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  async exchangeCodeForToken(code: string): Promise<TokenResponse> {
    const auth = Buffer.from(`${this.clientId}:${this.secretKey}`).toString('base64');

    const data = new URLSearchParams({
      grant_type: 'authorization_code',
      code: code,
    });

    try {
      const response = await axios.post(`${SSO_BASE_URL}/v2/oauth/token`, data.toString(), {
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          Host: 'login.eveonline.com',
        },
      });

      return response.data;
    } catch (error: unknown) {
      const message = isAxiosError(error) ? error.response?.data || error.message : 'Unknown error';
      logger.error(`Error exchanging code for token: ${message}`, error, { module: this.label });
      throw new Error('Failed to exchange authorization code for token');
    }
  }

  async validateAccessToken(accessToken: string): Promise<EVEJWTPayload> {
    // Always verify signature via JWKS. The JWKS fetcher uses stale-while-revalidate
    // caching with retry logic, so transient EVE SSO outages are handled there.
    // If JWKS is truly unavailable (no cache, no connectivity), this throws and
    // the caller should return 503 -- never accept unverified tokens.
    return await jwks.verifyJWT(accessToken, this.clientId);
  }

  async refreshAccessToken(refreshToken: string): Promise<TokenResponse> {
    const auth = Buffer.from(`${this.clientId}:${this.secretKey}`).toString('base64');

    const data = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });

    try {
      const response = await axios.post(`${SSO_BASE_URL}/v2/oauth/token`, data.toString(), {
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          Host: 'login.eveonline.com',
        },
      });

      return response.data;
    } catch (error: unknown) {
      const message = isAxiosError(error) ? error.response?.data || error.message : 'Unknown error';
      logger.error(`Error refreshing token: ${message}`, error, { module: this.label });
      throw new Error('Failed to refresh access token');
    }
  }

  async getCharacterInfo(accessToken: string): Promise<CharacterInfo> {
    try {
      const response = await axios.get(`${SSO_BASE_URL}/oauth/verify`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      return response.data;
    } catch (error: unknown) {
      const message = isAxiosError(error) ? error.response?.data || error.message : 'Unknown error';
      logger.error(`Error getting character info: ${message}`, error, { module: this.label });
      throw new Error('Failed to get character information');
    }
  }

  // Does not throw — token may already be expired/revoked
  async revokeRefreshToken(refreshToken: string): Promise<void> {
    const auth = Buffer.from(`${this.clientId}:${this.secretKey}`).toString('base64');

    const data = new URLSearchParams({
      token_type_hint: 'refresh_token',
      token: refreshToken,
    });

    try {
      await axios.post(`${SSO_BASE_URL}/v2/oauth/revoke`, data.toString(), {
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          Host: 'login.eveonline.com',
        },
      });
    } catch (error: unknown) {
      const message = isAxiosError(error) ? error.response?.data || error.message : 'Unknown error';
      logger.error(`Error revoking token: ${message}`, error, { module: this.label });
    }
  }
}

export default BaseSso;
