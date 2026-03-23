import axios from 'axios';
import { getKillmailFromESI } from './parser';
import { resolveNames } from '../esi';
import { env } from '../config/env';
import type { ESIKillmail, ESIKillmailItem } from '@/types/esi';
import type {
  ZkbData,
  DroppedItem,
  EnrichedDroppedItem,
  EnrichedKillmailData,
} from '@/types/killmail';
import { logger } from '../utils/logger';

export async function fetchZkillData(killmailId: number): Promise<ZkbData> {
  try {
    const url = `https://zkillboard.com/api/killID/${killmailId}/`;
    const response = await axios.get(url, {
      headers: {
        'User-Agent': env.ESI_USER_AGENT,
        'Accept-Encoding': 'gzip',
      },
      timeout: 10000, // 10 second timeout
    });

    if (!response.data || !response.data[0]) {
      throw new Error('Invalid zkillboard response format');
    }

    const data = response.data[0];

    if (!data.zkb || !data.zkb.hash) {
      throw new Error('No zkillboard data found');
    }

    return {
      hash: data.zkb.hash,
      zkb: data.zkb,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Error fetching from zkillboard', error, { module: 'KILLMAIL_ENRICHMENT' });
    throw new Error(`Failed to fetch zkillboard data: ${message}`);
  }
}

export function extractDroppedItems(killmail: ESIKillmail): DroppedItem[] {
  if (!killmail.victim || !killmail.victim.items) {
    return [];
  }

  return killmail.victim.items
    .filter((item: ESIKillmailItem) => item.quantity_dropped && item.quantity_dropped > 0)
    .map((item: ESIKillmailItem) => ({
      item_type_id: item.item_type_id,
      quantity_dropped: item.quantity_dropped as number,
      flag: item.flag,
    }));
}

export async function enrichKillmail(killmailId: number): Promise<EnrichedKillmailData> {
  try {
    logger.debug(`Enriching killmail ${killmailId}...`, { module: 'KILLMAIL_ENRICHMENT' });

    const zkbData = await fetchZkillData(killmailId);

    const killmail = await getKillmailFromESI(killmailId, zkbData.hash);

    const droppedItems = extractDroppedItems(killmail);

    const idsToResolve: number[] = [];
    if (killmail.victim.character_id) idsToResolve.push(killmail.victim.character_id);
    if (killmail.victim.corporation_id) idsToResolve.push(killmail.victim.corporation_id);
    if (killmail.victim.alliance_id) idsToResolve.push(killmail.victim.alliance_id);

    idsToResolve.push(killmail.victim.ship_type_id);

    droppedItems.forEach((item) => {
      if (item.item_type_id && !idsToResolve.includes(item.item_type_id)) {
        idsToResolve.push(item.item_type_id);
      }
    });

    const nameMap: Record<number, string> = {};
    try {
      const resolvedNames = (await resolveNames(idsToResolve)) as Array<{
        id: number;
        name: string;
      }>;
      resolvedNames.forEach((item) => {
        nameMap[item.id] = item.name;
      });
    } catch {
      logger.warn('Failed to resolve names', { module: 'KILLMAIL_ENRICHMENT' });
    }

    const enrichedDroppedItems: EnrichedDroppedItem[] = droppedItems.map((item) => ({
      ...item,
      item_name: nameMap[item.item_type_id] || null,
    }));

    const enrichedData: EnrichedKillmailData = {
      killmail_id: killmailId,
      killmail_hash: zkbData.hash,

      zkb_location_id: zkbData.zkb.locationID || null,
      zkb_total_value: Math.round(zkbData.zkb.totalValue || 0),
      zkb_fitted_value: Math.round(zkbData.zkb.fittedValue || 0),
      zkb_dropped_value: Math.round(zkbData.zkb.droppedValue || 0),
      zkb_destroyed_value: Math.round(zkbData.zkb.destroyedValue || 0),

      kill_time: killmail.killmail_time,
      solar_system_id: killmail.solar_system_id,
      victim_character_id: killmail.victim.character_id ?? null,
      victim_character_name: killmail.victim.character_id
        ? (nameMap[killmail.victim.character_id] ?? null)
        : null,
      victim_corporation_id: killmail.victim.corporation_id ?? null,
      victim_corporation_name: killmail.victim.corporation_id
        ? (nameMap[killmail.victim.corporation_id] ?? null)
        : null,
      victim_alliance_id: killmail.victim.alliance_id ?? null,
      victim_alliance_name: killmail.victim.alliance_id
        ? (nameMap[killmail.victim.alliance_id] ?? null)
        : null,
      victim_ship_type_id: killmail.victim.ship_type_id,
      victim_ship_name: nameMap[killmail.victim.ship_type_id] ?? null,

      dropped_items: enrichedDroppedItems.length > 0 ? enrichedDroppedItems : null,

      enriched_at: new Date(),
      enrichment_error: null,
    };

    logger.debug(`Successfully enriched killmail ${killmailId}`, { module: 'KILLMAIL_ENRICHMENT' });
    return enrichedData;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Failed to enrich killmail ${killmailId}`, error, {
      module: 'KILLMAIL_ENRICHMENT',
    });

    return {
      killmail_id: killmailId,
      enriched_at: new Date(),
      enrichment_error: message,
    };
  }
}

export async function enrichKillmailsBatch(
  killmailIds: number[],
  delayMs = 1000
): Promise<EnrichedKillmailData[]> {
  const results: EnrichedKillmailData[] = [];

  for (const killmailId of killmailIds) {
    try {
      const enriched = await enrichKillmail(killmailId);
      results.push(enriched);

      if (delayMs > 0 && killmailIds.indexOf(killmailId) < killmailIds.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      results.push({
        killmail_id: killmailId,
        enriched_at: new Date(),
        enrichment_error: message,
      });
    }
  }

  return results;
}
