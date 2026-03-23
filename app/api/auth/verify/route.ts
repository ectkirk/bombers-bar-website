import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import { getRoles } from '@/lib/auth/roles';
import type { JWTPayload } from '@/types/api';
import { logger } from '@/lib/utils/logger';
import { handleRouteError } from '@/lib/api/errorHandler';

if (!process.env.JWT_SECRET) throw new Error('Missing required environment variable: JWT_SECRET');
const JWT_SECRET: string = process.env.JWT_SECRET;

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;

    if (!token) {
      return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    }

    let decoded: JWTPayload;
    try {
      decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
    } catch {
      logger.debug('JWT verification failed', { module: 'AUTH' });
      return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
    }

    const currentRoles = await getRoles(decoded.character_id);

    if (currentRoles.length === 0) {
      return NextResponse.json(
        { authenticated: false, user: null, error: 'Access revoked' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        character_id: decoded.character_id,
        character_name: decoded.character_name,
        roles: currentRoles,
      },
    });
  } catch (error: unknown) {
    return handleRouteError(error, 'Authentication verification failed', 'AUTH');
  }
}
