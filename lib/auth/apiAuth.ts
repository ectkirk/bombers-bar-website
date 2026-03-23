import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import { getRoles } from '@/lib/auth/roles';
import type { AuthUser } from '@/types/auth';
import type { JWTPayload } from '@/types/api';

if (!process.env.JWT_SECRET) throw new Error('Missing required environment variable: JWT_SECRET');
const JWT_SECRET: string = process.env.JWT_SECRET;

export async function verifyAuth(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) {
    return null;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;

    const currentRoles = await getRoles(decoded.character_id);

    if (currentRoles.length === 0) {
      return null;
    }

    return {
      character_id: decoded.character_id,
      character_name: decoded.character_name,
      roles: currentRoles,
    };
  } catch {
    return null;
  }
}

export function canManage(roles: string[]): boolean {
  return roles?.some((role: string) => ['admin', 'Council'].includes(role));
}
