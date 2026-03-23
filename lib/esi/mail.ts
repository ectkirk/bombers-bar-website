import { ESI_BASE_URL, esiGet, esiPost } from './core';
import { sleep } from '../utils/async';
import { logger } from '../utils/logger';
import { SRP_MAIL_FOOTER } from '../mail/constants';
import type { ShipsMap } from '@/types/srp';
import type {
  ESIMailHeader,
  ESIMailBody,
  ESIMailLabelsResponse,
  MailHeadersOptions,
  MailJob,
  MailResult,
} from '@/types/esi';

export async function sendMail(
  accessToken: string,
  senderCharacterId: number,
  {
    subject,
    body,
    recipients,
  }: {
    subject: string;
    body: string;
    recipients: Array<{ recipient_id: number; recipient_type: string }>;
  }
): Promise<number> {
  const url = `${ESI_BASE_URL}/characters/${senderCharacterId}/mail`;

  const payload = {
    approved_cost: 0,
    body,
    recipients,
    subject,
  };

  return await esiPost<number>(url, payload, accessToken);
}

export async function sendSRPConfirmationMail(
  accessToken: string,
  senderCharacterId: number,
  recipientCharacterId: number,
  recipientCharacterName: string,
  shipName: string,
  lossDate: string | Date,
  payoutAmount: number,
  killmailUrl: string
): Promise<number> {
  const subject = "O'Bomber-care - SRP Request Received";

  const formattedPayout = payoutAmount.toLocaleString('en-US');

  const lossDateStr = new Date(lossDate).toISOString().split('T')[0];
  const lossTimeStr = new Date(lossDate).toISOString().split('T')[1].split('.')[0];

  const body = `<b>SRP Request Received</b>

Greetings ${recipientCharacterName},

Your O'Bomber-care SRP request has been received and is now pending review.

<b>Request Details:</b>
• Pilot: ${recipientCharacterName}
• Ship: ${shipName}
• Loss Date: ${lossDateStr} ${lossTimeStr}
• Expected Payout: ${formattedPayout} ISK
• Killmail: <url=${killmailUrl}>${killmailUrl}</url>

Your request will be reviewed by leadership and processed accordingly. If approved, ISK will be sent directly to your character.

Fly safe.

- Bombers Bar Leadership

---
${SRP_MAIL_FOOTER}`.trim();

  return await sendMail(accessToken, senderCharacterId, {
    subject,
    body,
    recipients: [
      {
        recipient_id: recipientCharacterId,
        recipient_type: 'character',
      },
    ],
  });
}

export async function sendSRPRejectionMail(
  accessToken: string,
  mailSenderCharacterId: number,
  rejectedCharacterId: number,
  rejectedCharacterName: string,
  victimCharacterName: string,
  killmailUrl: string
): Promise<number> {
  const subject = "O'Bomber-care - SRP Request Rejected (Pilot Mismatch)";

  const body = `<b>SRP Request Rejected</b>

Greetings ${rejectedCharacterName},

Your O'Bomber-care SRP request has been automatically rejected.

<b>Reason:</b>
The pilot in the killmail (${victimCharacterName}) does not match your character (${rejectedCharacterName}).

<b>What to do:</b>
If this is your loss on an alt character, please have <b>${victimCharacterName}</b> submit the SRP request directly by sending a mail with the killmail link.

If you believe this is an error, please contact leadership on Discord.

<b>Killmail:</b> <url=${killmailUrl}>${killmailUrl}</url>

Fly safe.

- Bombers Bar Leadership

---
${SRP_MAIL_FOOTER}`.trim();

  return await sendMail(accessToken, mailSenderCharacterId, {
    subject,
    body,
    recipients: [
      {
        recipient_id: rejectedCharacterId,
        recipient_type: 'character',
      },
    ],
  });
}

export async function sendUnapprovedShipMail(
  accessToken: string,
  mailSenderCharacterId: number,
  rejectedCharacterId: number,
  rejectedCharacterName: string,
  shipName: string,
  killmailUrl: string,
  approvedShipsMap: ShipsMap
): Promise<number> {
  const subject = "O'Bomber-care - SRP Request Rejected (Ship Not Covered)";

  const { getShipsByGroup } = await import('../srp/shipTypes');

  const shipsByGroup = getShipsByGroup(approvedShipsMap);

  let shipList = '';
  for (const [groupName, ships] of Object.entries(shipsByGroup)) {
    const shipNames = ships.map((s) => s.name).join(', ');

    const shipWithNotes = ships.find((s) => s.notes);
    const notesSuffix = shipWithNotes ? ` - <b>*${shipWithNotes.notes}</b>` : '';

    shipList += `• ${groupName} (${shipNames}${notesSuffix})\n`;
  }

  const body = `<b>SRP Request - Ship Not Covered</b>

Greetings ${rejectedCharacterName},

Your O'Bomber-care SRP request has been automatically rejected.

<b>Reason:</b>
The ship type (${shipName}) is not covered under the O'Bomber-care program.

<b>Covered Ship Types:</b>
${shipList}

If you believe this is an error or have questions about coverage, please contact leadership on the Bombers Bar Discord.

<b>Killmail:</b> <url=${killmailUrl}>${killmailUrl}</url>

Fly safe.

- Bombers Bar Leadership

---
${SRP_MAIL_FOOTER}`.trim();

  return await sendMail(accessToken, mailSenderCharacterId, {
    subject,
    body,
    recipients: [
      {
        recipient_id: rejectedCharacterId,
        recipient_type: 'character',
      },
    ],
  });
}

export async function sendMailsWithRateLimit(
  _accessToken: string,
  mailBatch: MailJob[],
  delayMs: number = 15000
): Promise<MailResult[]> {
  const results: MailResult[] = [];

  for (let i = 0; i < mailBatch.length; i++) {
    const mailJob = mailBatch[i];

    try {
      const result = await mailJob.sendFunction();
      results.push({
        index: i,
        status: 'success',
        result: result,
        ...mailJob.metadata,
      });

      if (i < mailBatch.length - 1) {
        await sleep(delayMs);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      results.push({
        index: i,
        status: 'error',
        error: error.message,
        ...mailJob.metadata,
      });

      logger.error(`Failed to send mail ${i + 1}/${mailBatch.length}`, error, { module: 'MAIL' });

      if (i < mailBatch.length - 1) {
        await sleep(delayMs);
      }
    }
  }

  return results;
}

export async function getMailHeaders(
  accessToken: string,
  characterId: number,
  options: MailHeadersOptions = {}
): Promise<ESIMailHeader[]> {
  const url = `${ESI_BASE_URL}/characters/${characterId}/mail`;
  const params: Record<string, string | number | boolean> = {};

  if (options.lastMailId) {
    params.last_mail_id = options.lastMailId;
  }

  if (options.labels && options.labels.length > 0) {
    params.labels = options.labels.join(',');
  }

  return await esiGet<ESIMailHeader[]>(url, accessToken, params);
}

export async function getMailContent(
  accessToken: string,
  characterId: number,
  mailId: number
): Promise<ESIMailBody> {
  const url = `${ESI_BASE_URL}/characters/${characterId}/mail/${mailId}`;
  return await esiGet<ESIMailBody>(url, accessToken);
}

export async function getMailLabels(
  accessToken: string,
  characterId: number
): Promise<ESIMailLabelsResponse> {
  const url = `${ESI_BASE_URL}/characters/${characterId}/mail/labels`;
  return await esiGet<ESIMailLabelsResponse>(url, accessToken);
}
