import { getAllApprovedShips } from '../srp/shipTypes';
import { loadFleetCommandersMap } from '../killmail/parser';
import { logger } from '../utils/logger';
import { getAllProcessedMailIds } from '@/lib/queries/srp';
import { getErrorMessage } from '@/types/api';
import type { FCInfo } from '@/types';
import type { MailHeader, MailProcessingResult } from '@/types/api';
import { bulkResolveNames } from './helpers';
import { validateAndCategorizeMails, recordNonSrpMails } from './categorization';
import { processValidatedMail, handleProcessingError } from './validationHandlers';

type ProcessingResult = MailProcessingResult;
type FCMap = Map<string, FCInfo>;

export interface ProcessMailsParams {
  accessToken: string;
  characterId: number;
  mailHeaders: MailHeader[];
}

export async function processMailsForSRP({
  accessToken,
  characterId,
  mailHeaders,
}: ProcessMailsParams): Promise<ProcessingResult> {
  const results: ProcessingResult = {
    processed: 0,
    created: 0,
    skipped: 0,
    errors: [],
  };

  try {
    const processedMailIdsList = await getAllProcessedMailIds();
    const processedMailIds = new Set(processedMailIdsList.map((id) => Number(id)));

    const unprocessedMails = mailHeaders.filter(
      (m) => !processedMailIds.has(Number(m.mail_id)) && m.from !== characterId
    );

    logger.debug(`${unprocessedMails.length} unprocessed mails to check`, { module: 'MAIL' });

    const approvedShips = await getAllApprovedShips();
    const fcMap: FCMap = await loadFleetCommandersMap();

    const categorized = await validateAndCategorizeMails(
      accessToken,
      characterId,
      unprocessedMails,
      approvedShips,
      results
    );

    const nameMap = await bulkResolveNames(
      categorized.allIdsToResolve,
      categorized.allSenderIds
    );

    await recordNonSrpMails(
      categorized.bannedMails,
      categorized.notSrpMails,
      categorized.multipleKillmailMails,
      categorized.errorMails,
      nameMap
    );

    for (const { mailHeader, mailBody, validation } of categorized.validatedMails) {
      const senderName = nameMap[mailHeader.from] || 'Unknown';

      try {
        await processValidatedMail(
          characterId,
          mailHeader,
          mailBody,
          validation,
          nameMap,
          fcMap,
          results
        );
      } catch (error: unknown) {
        await handleProcessingError(
          characterId,
          mailHeader,
          mailBody,
          validation,
          senderName,
          error,
          results
        );
      }
    }

    logger.info(
      `Processing complete: ${results.created} created, ${results.skipped} skipped, ${results.errors.length} errors`,
      { module: 'MAIL' }
    );
  } catch (error: unknown) {
    const errorMessage = getErrorMessage(error);
    logger.error('Fatal error in mail processing', error, { module: 'MAIL' });
    results.errors.push({ mail_id: 0, subject: '', error: errorMessage });
  }

  return results;
}
