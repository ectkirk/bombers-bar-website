import { queueMailSend } from '../pendingMailQueue';
import { getProximityData } from '../killmail/parser';
import { logger } from '../utils/logger';
import {
  findSrpRequestByKillmailIdForDupe,
  createAutoRejectedSrpRequest,
  createPendingSrpRequest,
} from '@/lib/queries/srp';
import { KILLMAIL_AGE_THRESHOLD_DAYS, MS_PER_DAY } from '@/lib/constants/time';
import { getErrorMessage } from '@/types/api';
import type { ProximityData, ParsedKillmailShared, FCInfo } from '@/types';
import type { ValidationResult } from '@/types/srp';
import type { MailHeader, MailProcessingResult } from '@/types/api';
import {
  enrichKillmailWithNameMap,
  extractKillmailUrl,
  recordProcessedMail,
  sendDuplicateRejectionMail,
  handleDuplicateKillmail,
} from './helpers';

type ParsedKillmail = ParsedKillmailShared;
type ProcessingResult = MailProcessingResult;
type FCMap = Map<string, FCInfo>;

export async function createAutoRejectedSRPRequestHelper(
  mailHeader: MailHeader,
  mailBody: string,
  validation: ValidationResult | null,
  rejectionReason: string,
  rejectionType: string,
  senderName: string,
  proximityData: ProximityData | null
): Promise<number> {
  const killmailData: Partial<ParsedKillmail> = validation?.killmail_data || {};

  try {
    const srpRequest = await createAutoRejectedSrpRequest({
      character_id: BigInt(mailHeader.from),
      character_name: senderName,
      corporation_id: killmailData.victim_corporation_id
        ? BigInt(killmailData.victim_corporation_id)
        : null,
      corporation_name: killmailData.victim_corporation_name || null,
      alliance_id: killmailData.victim_alliance_id ? BigInt(killmailData.victim_alliance_id) : null,
      alliance_name: killmailData.victim_alliance_name || null,
      killmail_id: killmailData.killmail_id ? BigInt(killmailData.killmail_id) : null,
      killmail_hash: killmailData.hash || '',
      killmail_time: killmailData.killmail_time
        ? new Date(killmailData.killmail_time)
        : new Date(mailHeader.timestamp),
      ship_type_id: killmailData.victim_ship_type_id || null,
      ship_name: killmailData.victim_ship_name || 'Unknown Ship',
      solar_system_id: killmailData.solar_system_id || null,
      solar_system_name: killmailData.solar_system_name || null,
      denial_reason: rejectionReason,
      mail_id: BigInt(mailHeader.mail_id),
      mail_subject: mailHeader.subject,
      mail_body: mailBody,
      proximity_data: proximityData || undefined,
      submitted_at: new Date(mailHeader.timestamp),
    });

    await recordProcessedMail(mailHeader, senderName, rejectionType, {
      mailBody,
      errorMessage: rejectionReason,
      srpRequestId: srpRequest.id,
    });

    return srpRequest.id;
  } catch (error: unknown) {
    const isUniqueConstraintError =
      error instanceof Error &&
      error.message.includes('unique constraint') &&
      error.message.includes('killmail_id') &&
      killmailData.killmail_id;

    if (isUniqueConstraintError) {
      logger.warn(`Duplicate killmail in auto-rejection for mail ${mailHeader.mail_id}`, {
        module: 'MAIL',
      });

      const existingRequest = await findSrpRequestByKillmailIdForDupe(
        BigInt(killmailData.killmail_id!)
      );

      await recordProcessedMail(mailHeader, senderName, 'duplicate', {
        mailBody,
        errorMessage: 'Duplicate killmail (batch collision)',
        srpRequestId: existingRequest?.id || null,
      });

      return -1;
    }
    throw error;
  }
}

async function handleUnapprovedShip(
  characterId: number,
  mailHeader: MailHeader,
  mailBody: string,
  validation: ValidationResult,
  results: ProcessingResult,
  proximityData: ProximityData | null,
  senderName: string
): Promise<void> {
  const shipName = validation.killmail_data?.victim_ship_name || 'Unknown';
  const killmailUrl = extractKillmailUrl(
    mailBody,
    validation.killmail_data?.killmail_id || 0
  );
  const rejectionReason = `Auto-Rejected: Ship type not approved for O'Bomber-care`;

  await createAutoRejectedSRPRequestHelper(
    mailHeader,
    mailBody,
    validation,
    rejectionReason,
    'rejected_ship',
    senderName,
    proximityData
  );

  await queueMailSend({
    mailType: 'unapproved_ship',
    recipientCharacterId: mailHeader.from,
    payload: {
      mailSenderCharacterId: characterId,
      rejectedCharacterId: mailHeader.from,
      rejectedCharacterName: senderName,
      shipName,
      killmailUrl,
    },
    retryAfter: new Date(),
  });

  results.skipped++;
}

async function handleTooOldKillmail(
  characterId: number,
  mailHeader: MailHeader,
  mailBody: string,
  validation: ValidationResult,
  daysSinceKill: number,
  results: ProcessingResult,
  proximityData: ProximityData | null,
  senderName: string
): Promise<void> {
  const killmailUrl = extractKillmailUrl(
    mailBody,
    validation.killmail_data?.killmail_id || 0
  );
  const killmailTime = new Date(validation.killmail_data?.killmail_time || new Date());
  const formattedKillDate = killmailTime.toISOString().split('T')[0];
  const rejectionReason = `Auto-Rejected: Killmail older than 30 days (${Math.floor(daysSinceKill)} days old)`;

  await createAutoRejectedSRPRequestHelper(
    mailHeader,
    mailBody,
    validation,
    rejectionReason,
    'rejected_too_old',
    senderName,
    proximityData
  );

  await queueMailSend({
    mailType: 'too_old_rejection',
    recipientCharacterId: mailHeader.from,
    payload: {
      senderCharacterId: characterId,
      recipientCharacterId: mailHeader.from,
      recipientName: senderName,
      daysSinceKill: Math.floor(daysSinceKill),
      killDate: formattedKillDate,
      killmailUrl,
    },
    retryAfter: new Date(),
  });

  results.skipped++;
}

async function handleSenderMismatch(
  characterId: number,
  mailHeader: MailHeader,
  mailBody: string,
  validation: ValidationResult,
  results: ProcessingResult,
  proximityData: ProximityData | null,
  senderName: string
): Promise<void> {
  const victimName = validation.killmail_data?.victim_character_name || 'Unknown';
  const killmailUrl = extractKillmailUrl(
    mailBody,
    validation.killmail_data?.killmail_id || 0
  );
  const rejectionReason = `Auto-Rejected: Mail sender does not match killmail victim`;

  await createAutoRejectedSRPRequestHelper(
    mailHeader,
    mailBody,
    validation,
    rejectionReason,
    'rejected_pilot',
    senderName,
    proximityData
  );

  await queueMailSend({
    mailType: 'rejection',
    recipientCharacterId: mailHeader.from,
    payload: {
      mailSenderCharacterId: characterId,
      rejectedCharacterId: mailHeader.from,
      rejectedCharacterName: senderName,
      victimCharacterName: victimName,
      killmailUrl,
    },
    retryAfter: new Date(),
  });

  results.skipped++;
}

async function sendConfirmationMail(
  characterId: number,
  mailHeader: MailHeader,
  mailBody: string,
  validation: ValidationResult,
  characterName: string,
  shipName: string,
  nameMap: Record<number, string>
): Promise<void> {
  const mailSenderCharacterId = mailHeader.from;

  let mailSenderName = characterName;
  if (mailSenderCharacterId !== validation.killmail_data?.victim_character_id) {
    mailSenderName = nameMap[mailSenderCharacterId] || characterName;
  }

  const killmailUrl = extractKillmailUrl(
    mailBody,
    validation.killmail_data?.killmail_id || 0
  );

  await queueMailSend({
    mailType: 'confirmation',
    recipientCharacterId: mailSenderCharacterId,
    payload: {
      senderCharacterId: characterId,
      recipientCharacterId: mailSenderCharacterId,
      recipientCharacterName: mailSenderName,
      shipName,
      lossDate: validation.killmail_data?.killmail_time || new Date().toISOString(),
      payoutAmount: validation.payout_amount,
      killmailUrl,
    },
    retryAfter: new Date(),
  });
}

async function createSrpRequestAndConfirm(
  characterId: number,
  mailHeader: MailHeader,
  mailBody: string,
  validation: ValidationResult,
  nameMap: Record<number, string>,
  proximityData: ProximityData | null,
  senderName: string,
  results: ProcessingResult
): Promise<void> {
  const killmailData = validation.killmail_data!;
  const characterName = killmailData.victim_character_name || 'Unknown';
  const shipName = killmailData.victim_ship_name || validation.ship_info!.name;
  const systemName = killmailData.solar_system_name || null;
  const corporationName = killmailData.victim_corporation_name || null;
  const allianceName = killmailData.victim_alliance_name || null;
  const allianceId = killmailData.victim_alliance_id || null;

  const srpRequest = await createPendingSrpRequest({
    character_id: BigInt(killmailData.victim_character_id!),
    character_name: characterName,
    corporation_id: killmailData.victim_corporation_id
      ? BigInt(killmailData.victim_corporation_id)
      : null,
    corporation_name: corporationName,
    alliance_id: allianceId ? BigInt(allianceId) : null,
    alliance_name: allianceName,
    killmail_id: BigInt(killmailData.killmail_id),
    killmail_hash: killmailData.hash || '',
    killmail_time: new Date(killmailData.killmail_time),
    ship_type_id: killmailData.victim_ship_type_id,
    ship_name: shipName,
    is_polarized: validation.is_polarized || false,
    solar_system_id: killmailData.solar_system_id,
    solar_system_name: systemName,
    base_payout_amount: BigInt(validation.payout_amount),
    final_payout_amount: BigInt(validation.payout_amount),
    requires_fc_approval: validation.requires_fc_approval,
    mail_id: BigInt(mailHeader.mail_id),
    mail_subject: mailHeader.subject,
    mail_body: mailBody,
    validation_warnings: validation.warnings,
    proximity_data: proximityData || undefined,
  });

  await recordProcessedMail(mailHeader, senderName, 'srp_created', {
    mailBody,
    srpRequestId: srpRequest.id,
  });

  results.created++;

  await sendConfirmationMail(
    characterId,
    mailHeader,
    mailBody,
    validation,
    characterName,
    shipName,
    nameMap
  );
}

export async function processValidatedMail(
  characterId: number,
  mailHeader: MailHeader,
  mailBody: string,
  validation: ValidationResult,
  nameMap: Record<number, string>,
  fcMap: FCMap,
  results: ProcessingResult
): Promise<void> {
  const senderName = nameMap[mailHeader.from] || 'Unknown';

  if (validation.killmail_data) {
    validation.killmail_data = enrichKillmailWithNameMap(validation.killmail_data, nameMap);
  }

  let proximityData: ProximityData | null = null;
  if (validation.killmail_data?.killmail_id) {
    proximityData = await getProximityData(validation.killmail_data.killmail_id, fcMap);
  }

  if (!validation.valid) {
    const errorMsg = validation.errors.join('; ');
    const isUnapprovedShip = errorMsg.includes("not approved for O'Bomber-care");

    if (isUnapprovedShip) {
      await handleUnapprovedShip(
        characterId,
        mailHeader,
        mailBody,
        validation,
        results,
        proximityData,
        senderName
      );
      return;
    }

    await recordProcessedMail(mailHeader, senderName, 'invalid', {
      mailBody,
      errorMessage: `Invalid SRP: ${errorMsg}`,
    });
    results.errors.push({
      mail_id: mailHeader.mail_id,
      subject: mailHeader.subject,
      error: errorMsg,
    });
    return;
  }

  if (!validation.killmail_data) {
    return;
  }

  const killmailTime = new Date(validation.killmail_data.killmail_time);
  const daysSinceKill = (new Date().getTime() - killmailTime.getTime()) / MS_PER_DAY;

  if (daysSinceKill > KILLMAIL_AGE_THRESHOLD_DAYS) {
    await handleTooOldKillmail(
      characterId,
      mailHeader,
      mailBody,
      validation,
      daysSinceKill,
      results,
      proximityData,
      senderName
    );
    return;
  }

  if (mailHeader.from !== validation.killmail_data.victim_character_id) {
    await handleSenderMismatch(
      characterId,
      mailHeader,
      mailBody,
      validation,
      results,
      proximityData,
      senderName
    );
    return;
  }

  const isDuplicate = await handleDuplicateKillmail(
    characterId,
    mailHeader,
    mailBody,
    validation.killmail_data.killmail_id,
    senderName,
    results
  );

  if (isDuplicate) {
    return;
  }

  await createSrpRequestAndConfirm(
    characterId,
    mailHeader,
    mailBody,
    validation,
    nameMap,
    proximityData,
    senderName,
    results
  );
}

export async function handleProcessingError(
  characterId: number,
  mailHeader: MailHeader,
  mailBody: string,
  validation: ValidationResult,
  senderName: string,
  error: unknown,
  results: ProcessingResult
): Promise<void> {
  const isUniqueConstraintError =
    error instanceof Error &&
    error.message.includes('unique constraint') &&
    error.message.includes('killmail_id');

  if (isUniqueConstraintError && validation.killmail_data) {
    logger.warn(`Duplicate killmail detected in mail ${mailHeader.mail_id}`, { module: 'MAIL' });

    const killmailId = validation.killmail_data.killmail_id;
    const existingRequest = await findSrpRequestByKillmailIdForDupe(BigInt(killmailId));

    if (existingRequest) {
      const killmailUrl = extractKillmailUrl(mailBody, killmailId);

      await recordProcessedMail(mailHeader, senderName, 'duplicate', {
        mailBody,
        errorMessage: 'Duplicate killmail (batch collision)',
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
    }
    return;
  }

  const errorMessage = getErrorMessage(error);
  logger.error(`Error processing mail ${mailHeader.mail_id}`, error, { module: 'MAIL' });
  results.errors.push({
    mail_id: mailHeader.mail_id,
    subject: mailHeader.subject,
    error: errorMessage,
  });

  try {
    await recordProcessedMail(mailHeader, senderName, 'error', {
      errorMessage: `Processing error: ${errorMessage}`,
    });
  } catch (dbError: unknown) {
    logger.error(`Failed to mark mail ${mailHeader.mail_id} as processed`, dbError, {
      module: 'MAIL',
    });
  }
}
