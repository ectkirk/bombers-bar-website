import { NextResponse } from 'next/server';
import { reopenSrpRequest } from '@/lib/queries/srp';
import { withAuth } from '@/lib/api/withAuth';
import { formatSRPRequest } from '@/lib/api/formatters';
import { logger } from '@/lib/utils/logger';
import { handleRouteError } from '@/lib/api/errorHandler';
import { ROLE_GROUPS } from '@/lib/auth/permissions';
import type { AuthUser } from '@/types/auth';

function canManageStatus(user: AuthUser): boolean {
  return user.roles?.some((role) => (ROLE_GROUPS.CAN_MANAGE_FCS as readonly string[]).includes(role)) ?? false;
}

export const POST = withAuth(
  async (_request, user, context) => {
    try {
      const params = await context!.params;
      const srpId = parseInt(params.id);

      if (isNaN(srpId)) {
        return NextResponse.json({ error: 'Invalid SRP request ID' }, { status: 400 });
      }

      const srpRequest = await reopenSrpRequest(srpId, user.character_name);

      if (!srpRequest) {
        return NextResponse.json(
          { error: 'SRP request not found or not in denied status' },
          { status: 404 }
        );
      }

      logger.info(`SRP request ${srpId} reopened by ${user.character_name}`, { module: 'SRP' });

      return NextResponse.json(formatSRPRequest(srpRequest));
    } catch (error) {
      return handleRouteError(error, 'Failed to reopen SRP request', 'SRP');
    }
  },
  { permission: canManageStatus }
);
