import type { ESIWalletJournalEntry } from '@/types/esi';
import type {
  JournalResult,
  ReconciliationResult,
  DivisionResult,
  WalletReconciliationResult,
} from '@/types/api';

import {
  findLastJournalEntryId,
  insertJournalEntries,
  findMatchingJournalEntry,
  type WalletJournalInsert,
} from '@/lib/queries/wallet';
import {
  findApprovedSrpRequestsAwaitingPayment,
  markSrpRequestPaidViaReconciliation,
} from '@/lib/queries/srp';
import { getWalletJournal, resolveNames } from '../esi';
import { getMailerAccessToken } from '../mailerToken';
import { logger } from '../utils/logger';

export async function fetchAndSaveJournalEntries(
  accessToken: string,
  corporationId: number,
  division = 1
): Promise<JournalResult> {
  try {
    const lastId = await findLastJournalEntryId(division);

    logger.debug(
      `Division ${division}: Fetching journal entries${lastId ? ` newer than ${lastId}` : ' (initial fetch)'}`,
      { module: 'WALLET' }
    );

    const allEntries: ESIWalletJournalEntry[] = [];
    let page = 1;
    let hasMore = true;

    while (hasMore) {
      let entries: ESIWalletJournalEntry[];
      try {
        entries = await getWalletJournal(accessToken, corporationId, division, page);
      } catch (error: unknown) {
        if (error instanceof Error && error.message.includes('Requested page does not exist')) {
          hasMore = false;
          break;
        }
        throw error;
      }

      if (!entries || entries.length === 0) {
        hasMore = false;
        break;
      }

      if (lastId && entries.some((entry) => BigInt(entry.id) <= lastId)) {
        const newEntries = entries.filter((entry) => BigInt(entry.id) > lastId);
        allEntries.push(...newEntries);
        hasMore = false;
        break;
      }

      allEntries.push(...entries);
      page++;

      if (page > 10) {
        logger.warn(`Division ${division}: Reached page limit (10 pages)`, { module: 'WALLET' });
        hasMore = false;
      }
    }

    logger.debug(`Division ${division}: Fetched ${allEntries.length} new entries`, {
      module: 'WALLET',
    });

    const idsToResolve = new Set<number>();

    for (const entry of allEntries) {
      if (entry.first_party_id) idsToResolve.add(entry.first_party_id);
      if (entry.second_party_id) idsToResolve.add(entry.second_party_id);
      if (entry.tax_receiver_id) idsToResolve.add(entry.tax_receiver_id);

      if (entry.context_id && entry.context_id_type) {
        const validTypes = ['character_id', 'corporation_id', 'alliance_id'];
        if (validTypes.includes(entry.context_id_type)) {
          idsToResolve.add(entry.context_id);
        }
      }
    }

    const nameMap: Record<number, string> = {};
    if (idsToResolve.size > 0) {
      try {
        const resolvedNames = await resolveNames([...idsToResolve]);
        resolvedNames.forEach((item) => {
          nameMap[item.id] = item.name;
        });
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        logger.warn('Failed to bulk resolve names', { module: 'WALLET', error: errorMessage });
      }
    }

    if (allEntries.length === 0) {
      return { saved: 0, skipped: 0 };
    }

    const CHUNK_SIZE = 500;
    let totalSaved = 0;
    let totalSkipped = 0;

    const chunks: ESIWalletJournalEntry[][] = [];
    for (let i = 0; i < allEntries.length; i += CHUNK_SIZE) {
      chunks.push(allEntries.slice(i, i + CHUNK_SIZE));
    }

    for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex++) {
      const chunk = chunks[chunkIndex];

      const data: WalletJournalInsert[] = chunk.map((entry) => ({
        id: BigInt(entry.id),
        division,
        amount: entry.amount ?? 0,
        balance: entry.balance ?? 0,
        context_id: entry.context_id ? BigInt(entry.context_id) : null,
        context_id_type: entry.context_id_type || null,
        context_id_name: entry.context_id ? nameMap[entry.context_id] || null : null,
        date: new Date(entry.date),
        description: entry.description,
        first_party_id: entry.first_party_id ? BigInt(entry.first_party_id) : null,
        first_party_name: entry.first_party_id ? nameMap[entry.first_party_id] || null : null,
        reason: entry.reason || null,
        ref_type: entry.ref_type,
        second_party_id: entry.second_party_id ? BigInt(entry.second_party_id) : null,
        second_party_name: entry.second_party_id ? nameMap[entry.second_party_id] || null : null,
        tax: entry.tax || null,
        tax_receiver_id: entry.tax_receiver_id ? BigInt(entry.tax_receiver_id) : null,
        tax_receiver_name: entry.tax_receiver_id ? nameMap[entry.tax_receiver_id] || null : null,
      }));

      try {
        const savedCount = await insertJournalEntries(data);
        totalSaved += savedCount;
        totalSkipped += chunk.length - savedCount;
      } catch (error: unknown) {
        logger.error(
          `Division ${division}: Failed to insert chunk ${chunkIndex + 1}/${chunks.length}`,
          error,
          { module: 'WALLET' }
        );
        throw error;
      }
    }

    logger.info(
      `Division ${division}: saved ${totalSaved} entries, skipped ${totalSkipped} duplicates`,
      { module: 'WALLET' }
    );
    return { saved: totalSaved, skipped: totalSkipped };
  } catch (error: unknown) {
    logger.error('Error fetching journal entries', error, { module: 'WALLET' });
    throw error;
  }
}

export async function reconcileSRPPayments(): Promise<ReconciliationResult> {
  try {
    const pendingRequests = await findApprovedSrpRequestsAwaitingPayment();

    logger.debug(`Found ${pendingRequests.length} approved SRP requests awaiting payment`, {
      module: 'WALLET',
    });

    let reconciled = 0;
    let errors = 0;

    for (const srpRequest of pendingRequests) {
      try {
        const journalMatch = await findMatchingJournalEntry(
          srpRequest.id,
          srpRequest.killmail_id,
          srpRequest.character_id
        );

        if (journalMatch) {
          const journalAmount = Math.abs(Number(journalMatch.amount));
          const srpAmount = Number(srpRequest.final_payout_amount);

          if (journalAmount === srpAmount) {
            await markSrpRequestPaidViaReconciliation(
              srpRequest.id,
              journalMatch.id,
              BigInt(journalAmount),
              journalMatch.date
            );

            reconciled++;
          }
        }
      } catch (error: unknown) {
        logger.error(`Error reconciling SRP request ${srpRequest.id}`, error, { module: 'WALLET' });
        errors++;
      }
    }

    logger.info(`Reconciliation complete: ${reconciled} payments matched, ${errors} errors`, {
      module: 'WALLET',
    });

    return { reconciled, errors };
  } catch (error: unknown) {
    logger.error('Error during SRP reconciliation', error, { module: 'WALLET' });
    throw error;
  }
}

export async function runWalletReconciliation(): Promise<WalletReconciliationResult> {
  try {
    logger.info('Starting wallet reconciliation process', { module: 'WALLET' });

    const accessToken = await getMailerAccessToken();

    const corporationId = parseInt(process.env.EVE_CORPORATION_ID || '');
    if (!corporationId) {
      throw new Error('EVE_CORPORATION_ID not configured in environment');
    }

    let totalSaved = 0;
    let totalSkipped = 0;
    const divisionResults: Record<string, DivisionResult> = {};

    for (let division = 1; division <= 7; division++) {
      try {
        const journalResult = await fetchAndSaveJournalEntries(
          accessToken,
          corporationId,
          division
        );
        totalSaved += journalResult.saved;
        totalSkipped += journalResult.skipped;
        divisionResults[`division_${division}`] = {
          saved: journalResult.saved,
          skipped: journalResult.skipped,
        };
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        logger.error(`Failed to fetch division ${division}`, error, { module: 'WALLET' });
        divisionResults[`division_${division}`] = {
          saved: 0,
          skipped: 0,
          error: errorMessage,
        };
      }
    }

    logger.info(`All divisions processed: ${totalSaved} saved, ${totalSkipped} skipped`, {
      module: 'WALLET',
    });

    const reconcileResult = await reconcileSRPPayments();

    return {
      journalSaved: totalSaved,
      paymentsReconciled: reconcileResult.reconciled,
      divisions: divisionResults,
    };
  } catch (error: unknown) {
    logger.error('Reconciliation process failed', error, { module: 'WALLET' });
    throw error;
  }
}
