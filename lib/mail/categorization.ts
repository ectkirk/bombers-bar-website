import { getMailContent } from '../esi';
import { validateSRPRequest } from '../srp/validator';
import { queueMailSend } from '../pendingMailQueue';
import { isBanned } from '../banlist/checker';
import { getErrorMessage } from '@/types/api';
import { collectIdsFromKillmail, recordProcessedMail } from './helpers';
import { createAutoRejectedSRPRequestHelper } from './validationHandlers';
import type { ValidationResult, ShipsMap } from '@/types/srp';
import type {
  MailHeader,
  MailProcessingResult,
  ValidatedMail,
  BannedMail,
  NotSrpMail,
  MultipleKillmailMail,
  ErrorMail,
} from '@/types/api';

export interface CategorizationResult {
  validatedMails: ValidatedMail[];
  bannedMails: BannedMail[];
  notSrpMails: NotSrpMail[];
  multipleKillmailMails: MultipleKillmailMail[];
  errorMails: ErrorMail[];
  allIdsToResolve: number[];
  allSenderIds: Set<number>;
}

export async function validateAndCategorizeMails(
  accessToken: string,
  characterId: number,
  unprocessedMails: MailHeader[],
  approvedShips: ShipsMap,
  results: MailProcessingResult
): Promise<CategorizationResult> {
  const validatedMails: ValidatedMail[] = [];
  const bannedMails: BannedMail[] = [];
  const notSrpMails: NotSrpMail[] = [];
  const multipleKillmailMails: MultipleKillmailMail[] = [];
  const errorMails: ErrorMail[] = [];
  const allIdsToResolve: number[] = [];
  const allSenderIds = new Set<number>();

  for (const mailHeader of unprocessedMails) {
    results.processed++;
    allSenderIds.add(mailHeader.from);

    try {
      const bannedEntry = await isBanned(mailHeader.from, 'bb');
      if (bannedEntry) {
        bannedMails.push({ mailHeader, bannedEntry });
        results.skipped++;
        continue;
      }

      const mailContent = (await getMailContent(
        accessToken,
        characterId,
        mailHeader.mail_id
      )) as { body?: string };
      const mailBody = mailContent.body || '';

      const zkbPattern = /zkillboard\.com\/kill\/(\d+)/gi;
      const killReportPattern = /killReport:(\d+):([a-f0-9]{40})/gi;
      const zkbMatches = mailBody.match(zkbPattern) || [];
      const killReportMatches = mailBody.match(killReportPattern) || [];
      const totalKillmailLinks = zkbMatches.length + killReportMatches.length;

      if (totalKillmailLinks === 0) {
        notSrpMails.push({ mailHeader, mailBody });
        results.skipped++;
        continue;
      }

      if (totalKillmailLinks > 1) {
        const rejectionReason = `Multiple killmail links detected (${totalKillmailLinks} links found). Please submit one SRP request per killmail.`;

        await queueMailSend({
          mailType: 'multiple_killmails_rejection',
          recipientCharacterId: mailHeader.from,
          payload: {
            senderCharacterId: characterId,
            recipientCharacterId: mailHeader.from,
            totalKillmailLinks,
          },
          retryAfter: new Date(),
        });

        multipleKillmailMails.push({ mailHeader, mailBody, rejectionReason });
        results.skipped++;
        continue;
      }

      let validation: ValidationResult;
      try {
        validation = await validateSRPRequest(mailBody, approvedShips);
      } catch (error: unknown) {
        const errorMessage = getErrorMessage(error);
        errorMails.push({ mailHeader, mailBody, error: errorMessage });
        results.errors.push({
          mail_id: mailHeader.mail_id,
          subject: mailHeader.subject,
          error: `Validation failed: ${errorMessage}`,
        });
        continue;
      }

      validatedMails.push({ mailHeader, mailBody, validation });

      if (validation.killmail_data) {
        const killmailIds = collectIdsFromKillmail(validation.killmail_data);
        allIdsToResolve.push(...killmailIds);
      }
    } catch (error: unknown) {
      const errorMessage = getErrorMessage(error);
      results.errors.push({
        mail_id: mailHeader.mail_id,
        subject: mailHeader.subject,
        error: errorMessage,
      });
    }
  }

  return {
    validatedMails,
    bannedMails,
    notSrpMails,
    multipleKillmailMails,
    errorMails,
    allIdsToResolve,
    allSenderIds,
  };
}

export async function recordNonSrpMails(
  bannedMails: BannedMail[],
  notSrpMails: NotSrpMail[],
  multipleKillmailMails: MultipleKillmailMail[],
  errorMails: ErrorMail[],
  nameMap: Record<number, string>
): Promise<void> {
  for (const { mailHeader, bannedEntry } of bannedMails) {
    const senderName = nameMap[mailHeader.from] || 'Unknown';
    await recordProcessedMail(mailHeader, senderName, 'banned', {
      mailBody: '',
      errorMessage: `Sender is banned: ${bannedEntry.reason || 'No reason provided'}`,
    });
  }

  for (const { mailHeader, mailBody, rejectionReason } of multipleKillmailMails) {
    const senderName = nameMap[mailHeader.from] || 'Unknown';
    await createAutoRejectedSRPRequestHelper(
      mailHeader,
      mailBody,
      null,
      `Auto-rejected: ${rejectionReason}`,
      'rejected',
      senderName,
      null
    );
  }

  for (const { mailHeader, mailBody } of notSrpMails) {
    const senderName = nameMap[mailHeader.from] || 'Unknown';
    await recordProcessedMail(mailHeader, senderName, 'not_srp', {
      mailBody,
      errorMessage: 'No killmail link found',
    });
  }

  for (const { mailHeader, mailBody, error } of errorMails) {
    const senderName = nameMap[mailHeader.from] || 'Unknown';
    await recordProcessedMail(mailHeader, senderName, 'error', {
      mailBody,
      errorMessage: `Validation error: ${error}`,
    });
  }
}
