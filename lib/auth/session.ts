import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import { getRoles } from '@/lib/auth/roles';
import { isAuthorizedRole } from '@/lib/auth/permissions';
import type { Session } from '@/types/auth';
import { logger } from '@/lib/utils/logger';

if (!process.env.JWT_SECRET) throw new Error('Missing required environment variable: JWT_SECRET');
const JWT_SECRET: string = process.env.JWT_SECRET;

export async function getServerSession(
  requireAuthorizedRole: boolean = true
): Promise<Session | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return null;
    }

    const decoded = jwt.verify(token, JWT_SECRET) as Session;

    const currentRoles = await getRoles(decoded.character_id);

    if (requireAuthorizedRole) {
      const hasAuthorizedRole = currentRoles.some((role: string) => isAuthorizedRole(role));

      if (!hasAuthorizedRole) {
        return null;
      }
    }

    return {
      ...decoded,
      roles: currentRoles,
    };
  } catch (error) {
    logger.error('Session verification failed', error, { module: 'AUTH' });
    return null;
  }
}

export async function getPublicSession(): Promise<Session | null> {
  return getServerSession(false);
}
