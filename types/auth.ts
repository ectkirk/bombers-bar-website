import type { Algorithm } from 'jsonwebtoken';

export interface AxiosErrorResponse {
  response?: {
    data?: unknown;
    status?: number;
    statusText?: string;
  };
  message: string;
  code?: string;
}

export function isAxiosError(error: unknown): error is AxiosErrorResponse {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as AxiosErrorResponse).message === 'string'
  );
}

// Index signature required for Node.js crypto.createPublicKey() compatibility
export interface JWKSKey {
  kid: string;
  kty: string;
  alg: string;
  use?: string;
  n?: string;
  e?: string;
  x5c?: string[];
  x5t?: string;
  [key: string]: string | string[] | undefined;
}

export interface JWTVerifyOptions {
  algorithms: Algorithm[];
  issuer: [string, ...string[]];
  complete: boolean;
}

export interface Session {
  character_id: number;
  character_name: string;
  corporation_id?: number;
  corporation_name?: string;
  alliance_id?: number;
  alliance_name?: string;
  roles?: string[];
}

export interface AuthUser {
  character_id: number;
  character_name: string;
  corporation_id?: number;
  corporation_name?: string;
  alliance_id?: number;
  alliance_name?: string;
  roles: string[];
}

export interface AuthObject {
  character_id: number;
  character_name: string;
  roles: string[];
}

export interface SSOConfig {
  clientId: string;
  secretKey: string;
  callbackUrl: string;
  label?: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
}

// Field names match EVE SSO's PascalCase convention
export interface CharacterInfo {
  CharacterID: number;
  CharacterName: string;
  ExpiresOn: string;
  Scopes: string;
  TokenType: string;
  CharacterOwnerHash: string;
  IntellectualProperty: string;
}

export interface JWKS {
  keys: JWKSKey[];
}

export interface EVEJWTPayload {
  sub: string;
  name: string;
  iss: string;
  exp: number;
  iat?: number;
  aud: string[];
  scp?: string | string[];
  jti?: string;
  owner?: string;
}

export function isEVEJWTPayload(payload: unknown): payload is EVEJWTPayload {
  if (typeof payload !== 'object' || payload === null) {
    return false;
  }

  const obj = payload as Record<string, unknown>;

  return (
    typeof obj.sub === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.iss === 'string' &&
    typeof obj.exp === 'number' &&
    Array.isArray(obj.aud)
  );
}
