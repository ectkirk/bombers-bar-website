import axios from 'axios';

import type { ESIKillmail, ESIKillmailItem } from '@/types/esi';
import { findAllFleetCommanders } from '@/lib/queries/fleets';
import type { ProximityData, FCInfo } from '@/types';
import type {
  KillReportLinkData,
  PolarizedResult,
  ParsedKillmail,
  ParseKillmailResult,
} from '@/types/killmail';

import { ESI_BASE_URL, esiGet } from '../esi';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { POLARIZED_TORPEDO_LAUNCHER_TYPE_ID, HIGH_SLOT_FLAGS } from '../constants/eve';

export function extractKillmailId(text: string): number | null {
  const regex = /zkillboard\.com\/kill\/(\d+)/i;
  const match = text.match(regex);

  if (match && match[1]) {
    return parseInt(match[1]);
  }

  return null;
}

export function extractKillReportLink(text: string): KillReportLinkData | null {
  const regex = /killReport:(\d+):([a-f0-9]{40})/i;
  const match = text.match(regex);

  if (match && match[1] && match[2]) {
    return {
      killmailId: parseInt(match[1]),
      hash: match[2],
    };
  }

  return null;
}

export async function getKillmailHash(killmailId: number): Promise<string> {
  try {
    const url = `https://zkillboard.com/api/killID/${killmailId}/`;
    const response = await axios.get(url, {
      headers: {
        'User-Agent': env.ESI_USER_AGENT,
        'Accept-Encoding': 'gzip',
      },
    });

    if (!response.data || !response.data[0] || !response.data[0].zkb) {
      throw new Error('Invalid zkillboard response format');
    }

    const hash = response.data[0].zkb.hash;
    if (!hash) {
      throw new Error('No hash found in zkillboard response');
    }

    return hash;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Error fetching hash from zkillboard', error, { module: 'KILLMAIL' });
    throw new Error(`Failed to fetch killmail hash: ${message}`);
  }
}

export async function getKillmailFromESI(killmailId: number, hash: string): Promise<ESIKillmail> {
  try {
    const url = `${ESI_BASE_URL}/killmails/${killmailId}/${hash}/`;
    const killmail = await esiGet(url);

    if (!killmail) {
      throw new Error('ESI returned empty killmail data');
    }

    return killmail as ESIKillmail;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Error fetching from ESI', error, { module: 'KILLMAIL' });
    throw new Error(`Failed to fetch killmail from ESI: ${message}`);
  }
}

export function parseKillmail(killmail: ESIKillmail): ParsedKillmail {
  if (!killmail) {
    throw new Error('Killmail data is null or undefined');
  }

  if (!killmail.victim) {
    throw new Error('Killmail missing victim data');
  }

  return {
    killmail_id: killmail.killmail_id,
    killmail_time: killmail.killmail_time,
    victim_character_id: killmail.victim.character_id || 0,
    victim_corporation_id: killmail.victim.corporation_id,
    victim_alliance_id: killmail.victim.alliance_id || null,
    victim_ship_type_id: killmail.victim.ship_type_id,
    damage_taken: killmail.victim.damage_taken,
    items: killmail.victim.items || [],
    solar_system_id: killmail.solar_system_id,
    attackers_count: killmail.attackers ? killmail.attackers.length : 0,
  };
}

export function hasPolarizedWeapons(items: ESIKillmailItem[]): PolarizedResult {
  if (!items || !Array.isArray(items)) {
    return {
      is_polarized: false,
      count: 0,
      warning: null,
    };
  }

  const polarizedCount = items.filter(
    (item) =>
      item.item_type_id === POLARIZED_TORPEDO_LAUNCHER_TYPE_ID &&
      (HIGH_SLOT_FLAGS as readonly number[]).includes(item.flag)
  ).length;

  let warning = null;
  if (polarizedCount > 0 && polarizedCount < 3) {
    warning = `Only ${polarizedCount} polarized launcher(s) fitted (expected 3 for full polarized fit)`;
  }

  return {
    is_polarized: polarizedCount > 0,
    count: polarizedCount,
    warning: warning,
  };
}

export async function loadFleetCommandersMap(): Promise<Map<string, FCInfo>> {
  const fcMap = new Map<string, FCInfo>();

  try {
    const fleetCommanders = await findAllFleetCommanders();

    for (const fc of fleetCommanders) {
      const fcInfo: FCInfo = {
        fc_id: fc.id,
        status: fc.status,
        rank: fc.rank,
        main_character_name: fc.main_character_name,
      };

      if (fc.main_character_id) {
        fcMap.set(String(fc.main_character_id), fcInfo);
      }

      if (fc.bb_corp_alt_id) {
        fcMap.set(String(fc.bb_corp_alt_id), fcInfo);
      }

      if (fc.additional_alts) {
        const alts =
          typeof fc.additional_alts === 'string'
            ? JSON.parse(fc.additional_alts as string)
            : fc.additional_alts;

        if (Array.isArray(alts)) {
          for (const alt of alts) {
            if (alt.character_id) {
              fcMap.set(String(alt.character_id), fcInfo);
            }
          }
        }
      }
    }

    logger.info(
      `Loaded ${fleetCommanders.length} Fleet Commanders (${fcMap.size} character IDs mapped)`,
      { module: 'KILLMAIL' }
    );
    return fcMap;
  } catch {
    logger.warn('Failed to load Fleet Commanders', { module: 'KILLMAIL' });
    return fcMap;
  }
}

function attachFCsToKillmail<T extends { attackers?: number[] }>(
  km: T,
  fcMap: Map<string, FCInfo>
): T & { fleet_commanders?: FCInfo[] } {
  if (!km.attackers || !Array.isArray(km.attackers)) {
    return km;
  }

  const fcs: FCInfo[] = [];
  const fcSet = new Set<number>();

  for (const attackerId of km.attackers) {
    const fcInfo = fcMap.get(String(attackerId));
    if (fcInfo && !fcSet.has(fcInfo.fc_id)) {
      fcs.push(fcInfo);
      fcSet.add(fcInfo.fc_id);
    }
  }

  return {
    ...km,
    fleet_commanders: fcs.length > 0 ? fcs : undefined,
  };
}

export function enrichProximityWithFCs(
  proximityData: ProximityData,
  fcMap: Map<string, FCInfo>
): ProximityData {
  if (!proximityData || !fcMap || fcMap.size === 0) {
    return proximityData;
  }

  const enrichedData = { ...proximityData };

  if (enrichedData.relatedKillmails && Array.isArray(enrichedData.relatedKillmails)) {
    enrichedData.relatedKillmails = enrichedData.relatedKillmails.map((km) =>
      attachFCsToKillmail(km, fcMap)
    );
  }

  if (enrichedData.victimAsAttacker && Array.isArray(enrichedData.victimAsAttacker)) {
    enrichedData.victimAsAttacker = enrichedData.victimAsAttacker.map((km) =>
      attachFCsToKillmail(km, fcMap)
    );
  }

  return enrichedData;
}

export async function getProximityData(
  killmailId: number,
  fcMap: Map<string, FCInfo> | null = null
): Promise<ProximityData | null> {
  try {
    const url = `https://edencom.net/api/killmails-by-proximity?killmailId=${killmailId}`;
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'BombersBar/1.0',
        'x-app-key': process.env.ECTRADE_API_KEY || '',
        'Accept-Encoding': 'gzip',
      },
      timeout: 5000,
    });

    let proximityData: ProximityData = response.data || null;

    if (proximityData && fcMap) {
      proximityData = enrichProximityWithFCs(proximityData, fcMap);
    }

    return proximityData;
  } catch {
    logger.info(`No proximity data found for ${killmailId}`, { module: 'KILLMAIL' });
    return null;
  }
}

export async function parseKillmailFromText(text: string): Promise<ParseKillmailResult> {
  let killmailId: number;
  let hash: string;
  let source: 'killReport' | 'zkillboard';

  // Prefer EVE in-game kill report link (includes hash, no zkillboard round-trip)
  const killReportData = extractKillReportLink(text);
  if (killReportData) {
    killmailId = killReportData.killmailId;
    hash = killReportData.hash;
    source = 'killReport';
    logger.debug(`Parsed EVE in-game kill link: ${killmailId} (hash from link)`, {
      module: 'KILLMAIL',
    });
  } else {
    const extractedId = extractKillmailId(text);
    if (!extractedId) {
      throw new Error(
        'No killmail link found in text (supported formats: EVE in-game kill link or zkillboard URL)'
      );
    }
    killmailId = extractedId;

    hash = await getKillmailHash(killmailId);
    source = 'zkillboard';
    logger.debug(`Parsed zkillboard URL: ${killmailId} (hash from zkillboard API)`, {
      module: 'KILLMAIL',
    });
  }

  const killmail = await getKillmailFromESI(killmailId, hash);
  const parsed = parseKillmail(killmail);
  parsed.hash = hash;

  const polarizedResult = hasPolarizedWeapons(parsed.items);

  return {
    hash,
    killmail,
    parsed,
    is_polarized: polarizedResult.is_polarized,
    polarized_count: polarizedResult.count,
    polarized_warning: polarizedResult.warning,
    source,
  };
}
