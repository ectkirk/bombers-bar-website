import { NextRequest, NextResponse } from 'next/server';

import { withAuth } from '@/lib/api/withAuth';
import { ROLES } from '@/lib/auth/roles';
import {
  getMailHeaders,
  getMailContent,
  getMailLabels,
  MAILER_CHARACTER_ID,
  checkESIHealth,
} from '@/lib/esi';
import { processMailsForSRP } from '@/lib/mail/processMailsForSRP';
import { sendQueuedMails } from '@/lib/mail/sendQueuedMails';
import { getMailerAccessToken } from '@/lib/mailerToken';
import { logger } from '@/lib/utils/logger';
import { getErrorMessage } from '@/types/api';
import { handleRouteError } from '@/lib/api/errorHandler';
import type { AuthUser } from '@/types/auth';

function canAccessMail(user: AuthUser): boolean {
  return (
    user.roles?.some((role) =>
      ([ROLES.ADMIN, ROLES.COUNCIL, ROLES.ACCOUNTANT] as string[]).includes(role)
    ) ?? false
  );
}

export const GET = withAuth(
  async (request: NextRequest) => {
    try {
      let accessToken;
      try {
        accessToken = await getMailerAccessToken();
      } catch (error: unknown) {
        return NextResponse.json(
          {
            error: 'No mailer token available',
            hint: 'Admin must authorize mailer service account via /api/auth/mailer-login first',
            details: getErrorMessage(error),
          },
          { status: 500 }
        );
      }

      const characterId = MAILER_CHARACTER_ID;

      if (!characterId) {
        return NextResponse.json(
          {
            error: 'Mailer character ID not configured',
            hint: 'Set MAILER_CHARACTER_ID environment variable',
          },
          { status: 500 }
        );
      }

      const searchParams = request.nextUrl.searchParams;
      const mailId = searchParams.get('mailId');
      const labels = searchParams.get('labels');
      const processMails = searchParams.get('processMails');

      if (mailId) {
        const parsedMailId = parseInt(mailId, 10);
        if (isNaN(parsedMailId)) {
          return NextResponse.json({ success: false, error: 'Invalid mail ID' }, { status: 400 });
        }

        const mail = await getMailContent(accessToken, characterId, parsedMailId);

        return NextResponse.json({
          success: true,
          mail: mail,
        });
      }

      if (labels === 'true') {
        const labelsData = await getMailLabels(accessToken, characterId);

        return NextResponse.json({
          success: true,
          labels: labelsData,
        });
      }

      const options: { lastMailId?: number } = {};
      const lastMailId = searchParams.get('lastMailId');
      if (lastMailId) {
        const parsedLastMailId = parseInt(lastMailId, 10);
        if (!isNaN(parsedLastMailId)) {
          options.lastMailId = parsedLastMailId;
        }
      }

      const mailHeaders = await getMailHeaders(accessToken, characterId, options);

      mailHeaders.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      let processingResults = null;
      let queueResults = null;
      if (processMails === 'true') {
        logger.debug('Checking ESI health status', { module: 'ADMIN' });
        const health = (await checkESIHealth()) as {
          healthy: boolean;
          issues: string[];
          warnings: string[];
        };

        if (!health.healthy) {
          logger.warn('ESI unhealthy, cannot process mails', {
            module: 'ADMIN',
            issues: health.issues,
          });
          return NextResponse.json(
            {
              success: false,
              error: 'ESI is currently unhealthy',
              esi_status: 'UNHEALTHY',
              issues: health.issues,
              warnings: health.warnings,
              hint: 'Wait for ESI to recover before processing mails',
            },
            { status: 503 }
          );
        }

        if (health.warnings.length > 0) {
          logger.warn('ESI degraded but proceeding', {
            module: 'ADMIN',
            warnings: health.warnings,
          });
        }

        processingResults = await processMailsForSRP({
          accessToken,
          characterId,
          mailHeaders,
        });

        queueResults = await sendQueuedMails(accessToken);
      }

      return NextResponse.json({
        success: true,
        mailHeaders: mailHeaders,
        count: mailHeaders.length,
        processingResults: processingResults,
        queueResults: queueResults,
      });
    } catch (error: unknown) {
      return handleRouteError(error, 'Failed to process mail request');
    }
  },
  { permission: canAccessMail }
);
