import axios from 'axios';
import jwt from 'jsonwebtoken';
import { createPublicKey, type KeyObject } from 'crypto';
import type { JWKSKey, JWTVerifyOptions, JWKS, EVEJWTPayload } from '@/types/auth';
import { isAxiosError, isEVEJWTPayload } from '@/types/auth';
import { logger } from '../utils/logger';

const METADATA_URL = 'https://login.eveonline.com/.well-known/oauth-authorization-server';

// Fresh TTL: serve cached JWKS without refetching
const JWKS_CACHE_TTL = 300;
// Retry config for JWKS fetch failures
const JWKS_FETCH_RETRIES = 2;
const JWKS_FETCH_RETRY_BASE_MS = 1000;

// EVE SSO may use either format
const ACCEPTED_ISSUERS = ['login.eveonline.com', 'https://login.eveonline.com'];

const EXPECTED_AUDIENCE = 'EVE Online';

// Stale-while-revalidate: keep last-known-good JWKS even after TTL expires.
// EVE SSO keys rotate very infrequently -- a stale keyset from hours ago is
// almost certainly still valid, and is far safer than skipping verification.
let jwksCache: JWKS | null = null;
let jwksCacheExpiry = 0;

async function fetchWithRetry(url: string, retries: number): Promise<unknown> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await axios.get(url, { timeout: 10000 });
      return response.data;
    } catch (error: unknown) {
      lastError = error;
      if (attempt < retries) {
        const delay = JWKS_FETCH_RETRY_BASE_MS * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}

export async function fetchJWKS(): Promise<JWKS> {
  // Serve from fresh cache
  if (jwksCache && Date.now() < jwksCacheExpiry) {
    return jwksCache;
  }

  try {
    const metadata = (await fetchWithRetry(METADATA_URL, JWKS_FETCH_RETRIES)) as Record<
      string,
      string
    >;

    const jwksUri = metadata.jwks_uri;
    if (!jwksUri) {
      throw new Error('JWKS URI not found in metadata');
    }

    const jwks = (await fetchWithRetry(jwksUri, JWKS_FETCH_RETRIES)) as JWKS;

    jwksCache = jwks;
    jwksCacheExpiry = Date.now() + JWKS_CACHE_TTL * 1000;

    return jwks;
  } catch (error: unknown) {
    // Stale-while-revalidate: use expired cache if available
    if (jwksCache) {
      const message = isAxiosError(error) ? error.message : 'Failed to fetch JWKS metadata';
      logger.warn(
        `JWKS fetch failed, using stale cache: ${message}`,
        { module: 'JWKS' }
      );
      return jwksCache;
    }

    // No cache at all -- fail closed
    const message = isAxiosError(error) ? error.message : 'Failed to fetch JWKS metadata';
    logger.error(`JWKS fetch failed with no cache available: ${message}`, error, {
      module: 'JWKS',
    });
    throw new Error('EVE SSO authentication unavailable - JWKS fetch failed');
  }
}

export async function getPublicKey(token: string): Promise<JWKSKey> {
  const jwks = await fetchJWKS();

  const header = jwt.decode(token, { complete: true })?.header;
  if (!header) {
    throw new Error('Invalid token format');
  }

  const key = jwks.keys.find((k) => k.kid === header.kid && k.alg === header.alg);

  if (!key) {
    throw new Error(`No matching public key found for kid: ${header.kid}, alg: ${header.alg}`);
  }

  return key;
}

function jwkToKeyObject(jwk: JWKSKey): KeyObject {
  return createPublicKey({ key: jwk, format: 'jwk' });
}

export async function verifyJWT(accessToken: string, clientId: string): Promise<EVEJWTPayload> {
  try {
    const publicKey = await getPublicKey(accessToken);
    const keyObject = jwkToKeyObject(publicKey);

    const verifyOptions: JWTVerifyOptions = {
      algorithms: [publicKey.alg as jwt.Algorithm],
      issuer: ACCEPTED_ISSUERS as [string, ...string[]],
      complete: false,
    };

    const decoded = jwt.verify(accessToken, keyObject, verifyOptions);

    if (!isEVEJWTPayload(decoded)) {
      throw new Error('Invalid JWT payload structure');
    }

    // Audience must contain both client_id and "EVE Online"
    if (!decoded.aud.includes(clientId)) {
      throw new Error(`Token audience does not include client_id: ${clientId}`);
    }

    if (!decoded.aud.includes(EXPECTED_AUDIENCE)) {
      throw new Error(`Token audience does not include expected value: ${EXPECTED_AUDIENCE}`);
    }

    return decoded;
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.name === 'TokenExpiredError') {
        throw new Error('Token has expired');
      } else if (error.name === 'JsonWebTokenError') {
        throw new Error(`Token verification failed: ${error.message}`);
      } else {
        logger.error(`JWT verification error: ${error.message}`, error, { module: 'JWKS' });
        throw error;
      }
    }
    throw new Error('JWT verification failed');
  }
}

