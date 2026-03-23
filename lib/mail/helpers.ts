import { resolveNames } from '../esi';
import { queueMailSend } from '../pendingMailQueue';
import { logger } from '../utils/logger';
import {
  upsertProcessedMail,
  findSrpRequestByKillmailIdForDupe,
} from '@/lib/queries/srp';
import { getErrorMessage } from '@/types/api';
import type { MailHeader, KillmailItem, KillmailData } from '@/types/api';

interface ExistingSrpRequest {
  id: number;
  final_payout_amount: bigint;
  paid_at: Date | null;
}

export function collectIdsFromKillmail(killmailData: KillmailData): number[] {
  const ids: number[] = [];

  if (killmailData.victim_character_id) ids.push(killmailData.victim_character_id);
  if (killmailData.victim_corporation_id) ids.push(killmailData.victim_corporation_id);
  if (killmailData.victim_alliance_id) ids.push(killmailData.victim_alliance_id);
  if (killmailData.victim_ship_type_id) ids.push(killmailData.victim_ship_type_id);
  if (killmailData.solar_system_id) ids.push(killmailData.solar_system_id);

  if (killmailData.items && Array.isArray(killmailData.items)) {
    killmailData.items.forEach((item: KillmailItem) => {
      if (item.item_type_id) {
        ids.push(item.item_type_id);
      }
    });
  }

  return ids;
}

export function enrichKillmailWithNameMap<T extends KillmailData>(
  killmailData: T,
  nameMap: Record<number, string>
): T {
  const enrichedData = { ...killmailData };

  if (enrichedData.victim_character_id) {
    enrichedData.victim_character_name = nameMap[enrichedData.victim_character_id] || 'Unknown';
  }
  if (enrichedData.victim_corporation_id) {
    enrichedData.victim_corporation_name = nameMap[enrichedData.victim_corporation_id] || 'Unknown';
  }
  if (enrichedData.victim_alliance_id) {
    enrichedData.victim_alliance_name = nameMap[enrichedData.victim_alliance_id] || null;
  }
  if (enrichedData.victim_ship_type_id) {
    enrichedData.victim_ship_name = nameMap[enrichedData.victim_ship_type_id] || 'Unknown';
  }
  if (enrichedData.solar_system_id) {
    enrichedData.solar_system_name = nameMap[enrichedData.solar_system_id] || null;
  }

  if (enrichedData.items && Array.isArray(enrichedData.items)) {
    enrichedData.items = enrichedData.items.map((item: KillmailItem) => ({
      ...item,
      item_type_name: item.item_type_id
        ? nameMap[item.item_type_id] || `Type ${item.item_type_id}`
        : null,
    }));
  }

  return enrichedData;
}

export function extractKillmailUrl(mailBody: string, killmailId: number): string {
  const zkbUrlMatch = mailBody.match(/(https?:\/\/zkillboard\.com\/kill\/\d+\/?)/i);
  return zkbUrlMatch ? zkbUrlMatch[0] : `https://zkillboard.com/kill/${killmailId}/`;
}

export async function recordProcessedMail(
  mailHeader: MailHeader,
  senderName: string,
  status: string,
  options: {
    mailBody?: string;
    errorMessage?: string;
    srpRequestId?: number | null;
  } = {}
): Promise<void> {
  await upsertProcessedMail({
    mail_id: BigInt(mailHeader.mail_id),
    from_character_id: BigInt(mailHeader.from),
    sender_name: senderName,
    subject: mailHeader.subject,
    mail_timestamp: new Date(mailHeader.timestamp),
    mail_body: options.mailBody,
    status,
    error_message: options.errorMessage,
    srp_request_id: options.srpRequestId,
  });
}

export async function bulkResolveNames(
  allIdsToResolve: number[],
  allSenderIds: Set<number>
): Promise<Record<number, string>> {
  const nameMap: Record<number, string> = {};
  try {
    const uniqueIds = [...new Set([...allIdsToResolve, ...Array.from(allSenderIds)])];
    const resolvedNames = (await resolveNames(uniqueIds)) as Array<{ id: number; name: string }>;
    resolvedNames.forEach((item) => {
      nameMap[item.id] = item.name;
    });
  } catch (error: unknown) {
    const errorMessage = getErrorMessage(error);
    logger.warn('Failed to bulk resolve names', { module: 'MAIL', error: errorMessage });
  }
  return nameMap;
}

export async function sendDuplicateRejectionMail(
  characterId: number,
  mailHeader: MailHeader,
  senderName: string,
  killmailUrl: string,
  existingRequest: ExistingSrpRequest
): Promise<void> {
  const isPaid = existingRequest.paid_at !== null;

  await queueMailSend({
    mailType: isPaid ? 'duplicate_paid_rejection' : 'duplicate_pending_rejection',
    recipientCharacterId: mailHeader.from,
    payload: {
      senderCharacterId: characterId,
      recipientCharacterId: mailHeader.from,
      recipientName: senderName,
      killmailUrl,
      srpRequestId: existingRequest.id,
      paidAmount: Number(existingRequest.final_payout_amount),
      paidDate: existingRequest.paid_at,
    },
    retryAfter: new Date(),
  });
}

export async function handleDuplicateKillmail(
  characterId: number,
  mailHeader: MailHeader,
  mailBody: string,
  killmailId: number,
  senderName: string,
  results: { skipped: number }
): Promise<boolean> {
  const existingRequest = await findSrpRequestByKillmailIdForDupe(BigInt(killmailId));

  if (!existingRequest) {
    return false;
  }

  const killmailUrl = extractKillmailUrl(mailBody, killmailId);

  await recordProcessedMail(mailHeader, senderName, 'duplicate', {
    mailBody,
    errorMessage: 'Duplicate killmail',
    srpRequestId: existingRequest.id,
  });

  await sendDuplicateRejectionMail(
    characterId,
    mailHeader,
    senderName,
    killmailUrl,
    existingRequest
  );

  results.skipped++;
  return true;
}
