import type { ESIKillmailShared, ESIKillmailItemShared, ParsedKillmailShared } from './index';

export type { ParsedKillmailShared as ParsedKillmail };
export type { ESIKillmailItemShared, ESIKillmailShared };

export interface KillReportLinkData {
  killmailId: number;
  hash: string;
}

export interface PolarizedResult {
  is_polarized: boolean;
  count: number;
  warning: string | null;
}

export interface ParseKillmailResult {
  hash: string;
  killmail: ESIKillmailShared;
  parsed: ParsedKillmailShared;
  is_polarized: boolean;
  polarized_count: number;
  polarized_warning: string | null;
  source: 'killReport' | 'zkillboard';
}

export interface ZkbData {
  hash: string;
  zkb: {
    locationID?: number;
    totalValue?: number;
    fittedValue?: number;
    droppedValue?: number;
    destroyedValue?: number;
    points?: number;
    npc?: boolean;
    solo?: boolean;
    awox?: boolean;
  };
}

export interface DroppedItem {
  item_type_id: number;
  quantity_dropped: number;
  flag: number;
}

export interface EnrichedDroppedItem extends DroppedItem {
  item_name: string | null;
}

export interface EnrichedKillmailData {
  killmail_id: number;
  killmail_hash?: string;
  zkb_location_id?: number | null;
  zkb_total_value?: number;
  zkb_fitted_value?: number;
  zkb_dropped_value?: number;
  zkb_destroyed_value?: number;
  kill_time?: string;
  solar_system_id?: number;
  victim_character_id?: number | null;
  victim_character_name?: string | null;
  victim_corporation_id?: number | null;
  victim_corporation_name?: string | null;
  victim_alliance_id?: number | null;
  victim_alliance_name?: string | null;
  victim_ship_type_id?: number;
  victim_ship_name?: string | null;
  dropped_items?: EnrichedDroppedItem[] | null;
  enriched_at: Date;
  enrichment_error: string | null;
}
