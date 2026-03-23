import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getMailerAccessToken } from '@/lib/mailerToken';
import { getMailHeaders, MAILER_CHARACTER_ID, checkESIHealth } from '@/lib/esi';
import { getQueueStats } from '@/lib/pendingMailQueue';
import { processMailsForSRP } from '@/lib/mail/processMailsForSRP';
import { sendQueuedMails } from '@/lib/mail/sendQueuedMails';
import { runWalletReconciliation } from '@/lib/wallet/reconciliation';
import type { CronResults } from '@/types/api';
import { logger } from '@/lib/utils/logger';

async function postToDiscord(results: CronResults) {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL;

  if (!webhookUrl) {
    logger.warn('DISCORD_WEBHOOK_URL not configured, skipping Discord notification', {
      module: 'CRON',
    });
    return;
  }

  const hasActivity =
    results.processed > 0 ||
    results.created > 0 ||
    (results.errors && results.errors.length > 0) ||
    results.reconciliationError ||
    !results.success ||
    (results.journalEntriesSaved && results.journalEntriesSaved > 0) ||
    (results.paymentsReconciled && results.paymentsReconciled > 0);

  if (!hasActivity) {
    logger.debug('No activity to report, skipping Discord notification', { module: 'CRON' });
    return;
  }

  try {
    const timestamp = new Date().toISOString();
    const durationSeconds = (results.duration_ms / 1000).toFixed(2);

    let color = 3066993; // Green
    if (!results.success || results.errors.length > 0) {
      color = 15158332; // Red
    } else if (results.reconciliationError) {
      color = 15105570; // Orange
    }

    const fields = [];

    if (results.esiHealth) {
      const warningText =
        results.esiHealth.warnings && results.esiHealth.warnings.length > 0
          ? `\n${results.esiHealth.warnings.join('\n')}`
          : '';

      fields.push({
        name: 'ESI Status',
        value: `${results.esiHealth.status}${warningText}`,
        inline: true,
      });
    }

    fields.push(
      {
        name: 'Mail Processing',
        value: `Processed: ${results.processed}\nCreated: ${results.created}\nSkipped: ${results.skipped}`,
        inline: true,
      },
      {
        name: 'Wallet Reconciliation',
        value: results.reconciliationError
          ? `Error: ${results.reconciliationError}`
          : `Journal Entries: ${results.journalEntriesSaved || 0}\nPayments Reconciled: ${results.paymentsReconciled || 0}`,
        inline: true,
      },
      {
        name: 'Performance',
        value: `Duration: ${durationSeconds}s`,
        inline: false,
      }
    );

    if (results.errors && results.errors.length > 0) {
      const errorMessages = results.errors
        .slice(0, 3)
        .map((err) => `Mail ${err.mail_id} (${err.subject || 'Unknown'}): ${err.error}`)
        .join('\n');
      const moreErrors =
        results.errors.length > 3 ? `\n... and ${results.errors.length - 3} more` : '';

      fields.push({
        name: 'Errors',
        value: errorMessages + moreErrors,
        inline: false,
      });
    }

    const embed = {
      title: results.success ? 'Cron Job Complete' : 'Cron Job Failed',
      description: `**O'Bomber-care** automated processing completed`,
      color: color,
      fields: fields,
      timestamp: timestamp,
      footer: {
        text: 'Bombers Bar SRP System',
      },
    };

    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ embeds: [embed] }),
    });

    logger.debug('Posted cron results to Discord', { module: 'CRON' });
  } catch (error: unknown) {
    logger.error('Failed to post to Discord', error, { module: 'CRON' });
  }
}

// EVE Online daily downtime: 11:00-12:00 UTC
function isDuringDowntime(): boolean {
  const now = new Date();
  const utcHour = now.getUTCHours();
  return utcHour === 11;
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    return NextResponse.json({ success: false, error: 'CRON_SECRET not configured' }, { status: 500 });
  }

  const expected = `Bearer ${cronSecret}`;
  const isValid =
    authHeader !== null &&
    authHeader.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(authHeader), Buffer.from(expected));

  if (!isValid) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  if (isDuringDowntime()) {
    logger.info('Skipping cron during EVE downtime (11:00-12:00 UTC)', { module: 'CRON' });
    return NextResponse.json({
      success: true,
      message: 'Skipped - EVE downtime window (11:00-12:00 UTC)',
      skipped_reason: 'downtime',
    });
  }

  const startTime = Date.now();
  const results: CronResults = {
    success: true,
    processed: 0,
    created: 0,
    skipped: 0,
    errors: [],
    duration_ms: 0,
    esiHealth: null,
    journalEntriesSaved: 0,
    paymentsReconciled: 0,
    reconciliationError: null,
  };

  try {
    logger.info('Starting automated mail processing', { module: 'CRON' });

    if (!MAILER_CHARACTER_ID) {
      logger.error('MAILER_CHARACTER_ID not configured', undefined, { module: 'CRON' });
      return NextResponse.json(
        {
          success: false,
          error: 'Mailer character ID not configured',
          hint: 'Set MAILER_CHARACTER_ID environment variable',
        },
        { status: 500 }
      );
    }

    logger.debug('Checking ESI health status', { module: 'CRON' });
    const health = (await checkESIHealth()) as {
      healthy: boolean;
      issues: string[];
      warnings: string[];
    };

    if (!health.healthy) {
      logger.warn('ESI unhealthy, skipping mail processing', {
        module: 'CRON',
        issues: health.issues,
      });

      const skipResults: CronResults = {
        ...results,
        duration_ms: Date.now() - startTime,
        message: 'Skipped - ESI Unhealthy',
        errors: health.issues.map((issue) => ({ mail_id: 0, error: issue })),
        esiHealth: {
          status: 'UNHEALTHY',
          warnings: health.warnings,
        },
      };

      await postToDiscord(skipResults);

      return NextResponse.json({
        success: true,
        message: 'Mail processing skipped due to ESI health issues',
        esi_status: 'UNHEALTHY',
        issues: health.issues,
        warnings: health.warnings,
      });
    }

    if (health.warnings.length > 0) {
      logger.warn('ESI degraded but proceeding', { module: 'CRON', warnings: health.warnings });
    }

    results.esiHealth = {
      status: health.healthy ? (health.warnings.length > 0 ? 'DEGRADED' : 'OK') : 'UNHEALTHY',
      warnings: health.warnings,
    };

    let accessToken: string;
    try {
      accessToken = await getMailerAccessToken();
      logger.debug('Mailer access token obtained', { module: 'CRON' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get mailer access token', error, { module: 'CRON' });

      const tokenErrorResults: CronResults = {
        ...results,
        success: false,
        errors: [{ mail_id: 0, error: `Failed to get mailer token: ${errorMessage}` }],
        duration_ms: Date.now() - startTime,
      };

      await postToDiscord(tokenErrorResults);

      return NextResponse.json(
        {
          success: false,
          error:
            'No mailer token available. Admin must authorize mailer service account via /api/auth/mailer-login first.',
          details: errorMessage,
        },
        { status: 500 }
      );
    }

    logger.debug('Checking for queued mails to retry', { module: 'CRON' });
    const queueStats = await getQueueStats();
    logger.debug('Queue stats retrieved', { module: 'CRON', stats: queueStats });

    await sendQueuedMails(accessToken);

    logger.debug('Running wallet reconciliation', { module: 'CRON' });
    try {
      const reconciliationResults = await runWalletReconciliation();
      logger.info('Reconciliation complete', {
        module: 'CRON',
        journalSaved: reconciliationResults.journalSaved,
        paymentsReconciled: reconciliationResults.paymentsReconciled,
      });
      results.journalEntriesSaved = reconciliationResults.journalSaved;
      results.paymentsReconciled = reconciliationResults.paymentsReconciled;
    } catch (error: unknown) {
      logger.error('Wallet reconciliation failed (non-fatal)', error, { module: 'CRON' });
      results.reconciliationError = error instanceof Error ? error.message : 'Unknown error';
    }

    logger.debug('Fetching mail headers', { module: 'CRON' });
    const mailHeaders = await getMailHeaders(accessToken, MAILER_CHARACTER_ID, {});
    logger.debug('Mail headers retrieved', { module: 'CRON', count: mailHeaders.length });

    const processingResults = await processMailsForSRP({
      accessToken,
      characterId: MAILER_CHARACTER_ID,
      mailHeaders,
    });

    results.processed = processingResults.processed;
    results.created = processingResults.created;
    results.skipped = processingResults.skipped;
    results.errors = processingResults.errors;

    results.duration_ms = Date.now() - startTime;

    logger.info('Processing complete', {
      module: 'CRON',
      processed: results.processed,
      created: results.created,
      skipped: results.skipped,
      duration_ms: results.duration_ms,
    });

    await postToDiscord(results);

    return NextResponse.json({
      success: true,
      message: 'Mail processing complete',
      results: results,
    });
  } catch (error: unknown) {
    results.duration_ms = Date.now() - startTime;
    results.success = false;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    results.errors.push({ mail_id: 0, error: `Fatal error: ${errorMessage}` });

    logger.error('Fatal error in mail processing', error, { module: 'CRON' });

    await postToDiscord(results);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        results: results,
      },
      { status: 500 }
    );
  }
}
