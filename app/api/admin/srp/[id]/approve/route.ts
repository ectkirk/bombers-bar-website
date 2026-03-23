import { NextResponse } from 'next/server';
import { findSrpRequestById, approveSrpRequest } from '@/lib/queries/srp';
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
      const payoutAmount = body.payout_amount;

      const existing = await findSrpRequestById(srpId);

      if (!existing) {
        return NextResponse.json({ error: 'SRP request not found' }, { status: 404 });
      }

      // Payout amount required if current is 0 (e.g., reopened auto-rejection with no calculated payout)
      const currentPayout = Number(existing.final_payout_amount);
      if (currentPayout === 0 && !payoutAmount) {
        return NextResponse.json(
          { error: 'Payout amount required for requests with no calculated payout' },
          { status: 400 }
        );
      }

      const srpRequest = await approveSrpRequest(
        srpId,
        BigInt(user.character_id),
        user.character_name,
        payoutAmount ? BigInt(payoutAmount) : undefined
      );

      if (!srpRequest) {
        return NextResponse.json({ error: 'Failed to approve SRP request' }, { status: 500 });
      }

      try {
        const killmailUrl = extractKillmailUrl(srpRequest.mail_body, srpRequest.killmail_id);

        await queueMailSend({
          mailType: 'manual_approval',
          recipientCharacterId: Number(srpRequest.character_id),
          payload: {
            senderCharacterId: parseInt(process.env.MAILER_CHARACTER_ID || ''),
            recipientCharacterId: Number(srpRequest.character_id),
            recipientName: srpRequest.character_name,
            payoutAmount: Number(srpRequest.final_payout_amount),
            shipName: srpRequest.ship_name,
            killmailUrl,
          },
          retryAfter: new Date(),
        });

        logger.info(
          `Queued approval mail for ${srpRequest.character_name} (${srpRequest.character_id}) - ${srpRequest.final_payout_amount} ISK`,
          { module: 'SRP' }
        );
      } catch (mailError) {
        logger.error('Failed to queue approval mail', mailError, { module: 'SRP' });
      }

      return NextResponse.json(formatSRPRequest(srpRequest));
    } catch (error) {
      return handleRouteError(error, 'Failed to approve SRP request', 'SRP');
    }
  },
  {
    permission: (user) =>
      user.roles.some((role) => (ROLE_GROUPS.CAN_MODIFY as readonly string[]).includes(role)),
  }
);
