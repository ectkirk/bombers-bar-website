import { NextResponse } from 'next/server';
import { findSrpRequestById, denySrpRequest } from '@/lib/queries/srp';
import { withAuth } from '@/lib/api/withAuth';
import { formatSRPRequest } from '@/lib/api/formatters';
import { queueMailSend } from '@/lib/pendingMailQueue';
import { logger } from '@/lib/utils/logger';
import { handleRouteError } from '@/lib/api/errorHandler';
import { extractKillmailUrl } from '@/lib/utils/killmailUrl';
import { ROLE_GROUPS } from '@/lib/auth/permissions';

export const POST = withAuth(
  async (request, user, context) => {
    try {
      const params = await context!.params;
      const srpId = parseInt(params.id);

      if (isNaN(srpId)) {
        return NextResponse.json({ error: 'Invalid SRP request ID' }, { status: 400 });
      }

      const body = await request.json();
      const rejectReason = body.reject_reason;

      if (!rejectReason) {
        return NextResponse.json({ error: 'Rejection reason is required' }, { status: 400 });
      }

      const existing = await findSrpRequestById(srpId);

      if (!existing) {
        return NextResponse.json({ error: 'SRP request not found' }, { status: 404 });
      }

      const srpRequest = await denySrpRequest(
        srpId,
        BigInt(user.character_id),
        user.character_name,
        rejectReason
      );

      if (!srpRequest) {
        return NextResponse.json({ error: 'Failed to reject SRP request' }, { status: 500 });
      }

      const isAutoRejection = srpRequest.admin_notes?.includes('[AUTO-REJECTION]') || false;

      if (!isAutoRejection) {
        try {
          const killmailUrl = extractKillmailUrl(srpRequest.mail_body, srpRequest.killmail_id);

          await queueMailSend({
            mailType: 'manual_denial',
            recipientCharacterId: Number(srpRequest.character_id),
            payload: {
              senderCharacterId: parseInt(process.env.MAILER_CHARACTER_ID || ''),
              recipientCharacterId: Number(srpRequest.character_id),
              recipientName: srpRequest.character_name,
              denialReason: rejectReason,
              killmailUrl,
            },
            retryAfter: new Date(),
          });

          logger.info(
            `Queued denial mail for ${srpRequest.character_name} (${srpRequest.character_id}) - Reason: ${rejectReason}`,
            { module: 'SRP' }
          );
        } catch (mailError) {
          logger.error('Failed to queue denial mail', mailError, { module: 'SRP' });
        }
      } else {
        logger.info(
          `Skipped denial mail for auto-rejection - ${srpRequest.character_name} (${srpRequest.character_id})`,
          { module: 'SRP' }
        );
      }

      return NextResponse.json(formatSRPRequest(srpRequest));
    } catch (error) {
      return handleRouteError(error, 'Failed to reject SRP request', 'SRP');
    }
  },
  {
    permission: (user) =>
      user.roles.some((role) => (ROLE_GROUPS.CAN_MODIFY as readonly string[]).includes(role)),
  }
);
