import { NextRequest, NextResponse } from 'next/server';
import { verifyAuth } from '@/lib/auth/apiAuth';
import { isAuthorizedRole } from '@/lib/auth/permissions';
import type { AuthUser } from '@/types/auth';

type RouteContext = { params: Promise<Record<string, string>> };

type AuthenticatedHandler = (
  request: NextRequest,
  user: AuthUser,
  context?: RouteContext
) => Promise<NextResponse>;

type PermissionCheck = (user: AuthUser) => boolean;

interface WithAuthOptions {
  permission?: PermissionCheck;
}

function defaultPermissionCheck(user: AuthUser): boolean {
  return user.roles?.some((role: string) => isAuthorizedRole(role)) ?? false;
}

export function withAuth(
  handler: AuthenticatedHandler,
  options?: WithAuthOptions
): (request: NextRequest, context?: RouteContext) => Promise<NextResponse> {
  const permissionCheck = options?.permission ?? defaultPermissionCheck;

  return async (request: NextRequest, context?: RouteContext): Promise<NextResponse> => {
    const user = await verifyAuth();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!permissionCheck(user)) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Insufficient permissions' },
        { status: 403 }
      );
    }

    return handler(request, user, context);
  };
}
