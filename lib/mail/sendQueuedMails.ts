import {
  sendSRPConfirmationMail,
  sendSRPRejectionMail,
  sendUnapprovedShipMail,
  sendMail,
  sendMailsWithRateLimit,
} from '../esi';
import { parseMailStopSpammingError } from '../esi';
import { getPendingMailsReadyToSend, markMailSent, updateMailRetry } from '../pendingMailQueue';
import { getAllApprovedShips } from '../srp/shipTypes';
import { resolveNames } from '../esi';
import { logger } from '../utils/logger';
import { SRP_MAIL_FOOTER } from './constants';
import type {
  PendingMail,
  QueuedMailResult,
  ConfirmationMailPayload,
  RejectionMailPayload,
  UnapprovedShipMailPayload,
  TooOldRejectionMailPayload,
  DuplicatePendingRejectionMailPayload,
  DuplicatePaidRejectionMailPayload,
  MultipleKillmailsRejectionMailPayload,
  ManualDenialMailPayload,
  ManualApprovalMailPayload,
} from '@/types/srp';
import type { MailBatchItem, MailSendResult, SpamError } from '@/types/api';

type SendResult = MailSendResult;

export async function sendQueuedMails(accessToken: string): Promise<QueuedMailResult> {
  const queuedMails = await getPendingMailsReadyToSend();

  if (queuedMails.length === 0) {
    return { sent: 0, failed: 0, retrying: 0 };
  }

  logger.debug(`Found ${queuedMails.length} queued mail(s) ready to send`, { module: 'MAIL' });

  const approvedShips = await getAllApprovedShips();

  const mailBatch: MailBatchItem[] = queuedMails.map((queuedMail: PendingMail) => {
    const payload = queuedMail.payload as Record<string, unknown>;

    return {
      queueId: queuedMail.id,
      mailType: queuedMail.mail_type,
      recipientId: queuedMail.recipient_character_id,
      attempts: queuedMail.attempts,
      sendFunction: async () => {
        if (queuedMail.mail_type === 'confirmation') {
          const typed = payload as unknown as ConfirmationMailPayload;
          return await sendSRPConfirmationMail(
            accessToken,
            typed.senderCharacterId,
            typed.recipientCharacterId,
            typed.recipientCharacterName,
            typed.shipName,
            typed.lossDate,
            typed.payoutAmount,
            typed.killmailUrl
          );
        } else if (queuedMail.mail_type === 'rejection') {
          const typed = payload as unknown as RejectionMailPayload;
          return await sendSRPRejectionMail(
            accessToken,
            typed.mailSenderCharacterId,
            typed.rejectedCharacterId,
            typed.rejectedCharacterName,
            typed.victimCharacterName,
            typed.killmailUrl
          );
        } else if (queuedMail.mail_type === 'unapproved_ship') {
          const typed = payload as unknown as UnapprovedShipMailPayload;
          return await sendUnapprovedShipMail(
            accessToken,
            typed.mailSenderCharacterId,
            typed.rejectedCharacterId,
            typed.rejectedCharacterName,
            typed.shipName,
            typed.killmailUrl,
            approvedShips
          );
        } else if (queuedMail.mail_type === 'too_old_rejection') {
          const typed = payload as unknown as TooOldRejectionMailPayload;
          return await sendMail(accessToken, typed.senderCharacterId, {
            subject: "O'Bomber-care - SRP Request Rejected (Too Old)",
            body: `<b>SRP Request Rejected - Killmail Too Old</b>

Greetings ${typed.recipientName || 'Pilot'},

Your O'Bomber-care SRP request has been automatically rejected.

<b>Reason:</b>
The killmail is ${typed.daysSinceKill} days old. O'Bomber-care only covers losses within the last 30 days.

<b>Killmail Details:</b>
• Kill Date: ${typed.killDate}
• Days Since Loss: ${typed.daysSinceKill} days
• Killmail: <url=${typed.killmailUrl}>${typed.killmailUrl}</url>

Please submit SRP requests within 30 days of your loss.

Fly safe.

- Bombers Bar Leadership

---
${SRP_MAIL_FOOTER}`.trim(),
            recipients: [
              {
                recipient_id: typed.recipientCharacterId,
                recipient_type: 'character',
              },
            ],
          });
        } else if (queuedMail.mail_type === 'duplicate_pending_rejection') {
          const typed = payload as unknown as DuplicatePendingRejectionMailPayload;
          return await sendMail(accessToken, typed.senderCharacterId, {
            subject: "O'Bomber-care - SRP Request Already Submitted",
            body: `<b>SRP Request Already Exists</b>

Greetings ${typed.recipientName || 'Pilot'},

Your O'Bomber-care SRP request has been automatically rejected.

<b>Reason:</b>
This killmail has already been submitted and is being processed (Request #${typed.srpRequestId}).

<b>Killmail:</b>
<url=${typed.killmailUrl}>${typed.killmailUrl}</url>

Please do not submit the same killmail multiple times. If you have questions about the status of your SRP request, please contact Bombers Bar leadership.

Fly safe.

- Bombers Bar Leadership

---
${SRP_MAIL_FOOTER}`.trim(),
            recipients: [
              {
                recipient_id: typed.recipientCharacterId,
                recipient_type: 'character',
              },
            ],
          });
        } else if (queuedMail.mail_type === 'duplicate_paid_rejection') {
          const typed = payload as unknown as DuplicatePaidRejectionMailPayload;
          const paidDate = typed.paidDate
            ? new Date(typed.paidDate).toISOString().split('T')[0]
            : 'Unknown';
          const formattedAmount = typed.paidAmount ? typed.paidAmount.toLocaleString() : 'Unknown';

          return await sendMail(accessToken, typed.senderCharacterId, {
            subject: "O'Bomber-care - SRP Request Rejected (Already Paid)",
            body: `<b>SRP Request Already Paid</b>

Greetings ${typed.recipientName || 'Pilot'},

Your O'Bomber-care SRP request has been automatically rejected.

<b>Reason:</b>
This killmail has already been paid out (Request #${typed.srpRequestId}).

<b>Payment Details:</b>
• Amount Paid: ${formattedAmount} ISK
• Payment Date: ${paidDate}
• Killmail: <url=${typed.killmailUrl}>${typed.killmailUrl}</url>

You cannot receive SRP payment twice for the same loss. If you believe this is an error, please contact Bombers Bar leadership.

Fly safe.

- Bombers Bar Leadership

---
${SRP_MAIL_FOOTER}`.trim(),
            recipients: [
              {
                recipient_id: typed.recipientCharacterId,
                recipient_type: 'character',
              },
            ],
          });
        } else if (queuedMail.mail_type === 'multiple_killmails_rejection') {
          const typed = payload as unknown as MultipleKillmailsRejectionMailPayload;
          const resolvedNames = (await resolveNames([typed.recipientCharacterId])) as Array<{
            id: number;
            name: string;
          }>;
          const recipientName = resolvedNames[0]?.name || 'Pilot';

          return await sendMail(accessToken, typed.senderCharacterId, {
            subject: "O'Bomber-care - SRP Request Rejected (Multiple Killmails)",
            body: `<b>SRP Request Rejected - Multiple Killmail Links</b>

Greetings ${recipientName},

Your O'Bomber-care SRP request has been automatically rejected.

<b>Reason:</b>
Your mail contained ${typed.totalKillmailLinks} killmail links. O'Bomber-care requires one mail per killmail for proper tracking and payment.

<b>What to do:</b>
Please submit separate SRP requests for each loss. Each mail should contain only one killmail link.

Fly safe.

- Bombers Bar Leadership

---
${SRP_MAIL_FOOTER}`.trim(),
            recipients: [
              {
                recipient_id: typed.recipientCharacterId,
                recipient_type: 'character',
              },
            ],
          });
        } else if (queuedMail.mail_type === 'manual_denial') {
          const typed = payload as unknown as ManualDenialMailPayload;
          return await sendMail(accessToken, typed.senderCharacterId, {
            subject: "O'Bomber-care - SRP Request Denied",
            body: `<b>SRP Request Denied</b>

Greetings ${typed.recipientName || 'Pilot'},

Your O'Bomber-care SRP request has been denied by an administrator.

<b>Reason:</b>
${typed.denialReason}

<b>Killmail:</b>
<url=${typed.killmailUrl}>${typed.killmailUrl}</url>

If you believe this was in error or have questions, please contact Bombers Bar leadership on Discord.

Fly safe.

- Bombers Bar Leadership

---
${SRP_MAIL_FOOTER}`.trim(),
            recipients: [
              {
                recipient_id: typed.recipientCharacterId,
                recipient_type: 'character',
              },
            ],
          });
        } else if (queuedMail.mail_type === 'manual_approval') {
          const typed = payload as unknown as ManualApprovalMailPayload;
          const formattedAmount = typed.payoutAmount
            ? typed.payoutAmount.toLocaleString()
            : 'Unknown';

          return await sendMail(accessToken, typed.senderCharacterId, {
            subject: "O'Bomber-care - SRP Approved & Paid!",
            body: `<b>SRP Request Approved & Paid</b>

Greetings ${typed.recipientName || 'Pilot'},

Great news! Your O'Bomber-care SRP request has been approved and paid.

<b>Payout Amount:</b>
${formattedAmount} ISK

<b>Ship Loss:</b>
${typed.shipName}

<b>Killmail:</b>
<url=${typed.killmailUrl}>${typed.killmailUrl}</url>

The ISK has been transferred to your account. Check your wallet!

Fly safe.

- Bombers Bar Leadership

---
${SRP_MAIL_FOOTER}`.trim(),
            recipients: [
              {
                recipient_id: typed.recipientCharacterId,
                recipient_type: 'character',
              },
            ],
          });
        }
        throw new Error(`Unknown mail type: ${queuedMail.mail_type}`);
      },
    };
  });

  const results = (await sendMailsWithRateLimit(accessToken, mailBatch)) as SendResult[];

  const queueResults: QueuedMailResult = {
    sent: 0,
    failed: 0,
    retrying: 0,
  };

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const mailJob = mailBatch[i];

    if (result.status === 'success') {
      await markMailSent(mailJob.queueId);
      queueResults.sent++;
    } else {
      const errorMessage =
        typeof result.error === 'string'
          ? result.error
          : result.error instanceof Error
            ? result.error.message
            : 'Unknown error';

      const spamError = parseMailStopSpammingError(
        typeof result.error === 'string' || !result.error ? null : result.error
      ) as SpamError | null;

      if (spamError) {
        await updateMailRetry(mailJob.queueId, spamError.retryAfterDate, errorMessage);
        queueResults.retrying++;
      } else {
        await updateMailRetry(mailJob.queueId, new Date(), errorMessage);
        queueResults.failed++;
        logger.warn(`Mail ${mailJob.queueId} failed - will retry`, {
          module: 'MAIL',
          error: errorMessage,
        });
      }
    }
  }

  logger.info(
    `Queue processed: ${queueResults.sent} sent, ${queueResults.failed} failed, ${queueResults.retrying} retrying`,
    { module: 'MAIL' }
  );

  return queueResults;
}
